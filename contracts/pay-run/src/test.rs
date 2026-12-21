#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{storage::Persistent, Address as _, Ledger},
    vec, Address, BytesN, Env, String,
};

fn bytes(env: &Env, fill: u8) -> BytesN<32> {
    BytesN::from_array(env, &[fill; 32])
}

fn setup() -> (Env, PayRunContractClient<'static>, Address) {
    let env = Env::default();
    env.ledger().with_mut(|ledger| {
        ledger.sequence_number = 100_000;
        ledger.min_persistent_entry_ttl = 500;
        ledger.max_entry_ttl = 1_000_000;
    });
    env.mock_all_auths();
    let contract_id = env.register(PayRunContract, ());
    let client = PayRunContractClient::new(&env, &contract_id);
    let employer = Address::generate(&env);
    (env, client, employer)
}

fn open_two_lines(
    env: &Env,
    client: &PayRunContractClient<'_>,
    employer: &Address,
) -> (u32, BytesN<32>, BytesN<32>) {
    let first = bytes(env, 1);
    let second = bytes(env, 2);
    let run_id = client.open_run(
        employer,
        &String::from_str(env, "December 2026"),
        &vec![env, first.clone(), second.clone()],
        &vec![env, bytes(env, 11), bytes(env, 12)],
    );
    (run_id, first, second)
}

#[test]
fn open_run_starts_with_every_line_unpaid() {
    let (env, client, employer) = setup();
    let (run_id, first, second) = open_two_lines(&env, &client, &employer);
    let status = client.status(&run_id);
    assert_eq!(status.paid, vec![&env]);
    assert_eq!(status.unpaid, vec![&env, first, second]);
}

#[test]
fn mark_paid_moves_one_line_and_leaves_the_other_unpaid() {
    let (env, client, employer) = setup();
    let (run_id, first, second) = open_two_lines(&env, &client, &employer);
    client.mark_paid(&employer, &run_id, &first, &bytes(&env, 9));
    let status = client.status(&run_id);
    assert_eq!(status.paid, vec![&env, first]);
    assert_eq!(status.unpaid, vec![&env, second]);
}

#[test]
fn marking_the_same_line_twice_fails() {
    let (env, client, employer) = setup();
    let (run_id, first, _) = open_two_lines(&env, &client, &employer);
    client.mark_paid(&employer, &run_id, &first, &bytes(&env, 9));
    let again = client.try_mark_paid(&employer, &run_id, &first, &bytes(&env, 8));
    assert_eq!(again, Err(Ok(Error::AlreadyPaid)));
}

#[test]
fn marking_with_the_wrong_signer_fails() {
    let (env, client, employer) = setup();
    let (run_id, first, _) = open_two_lines(&env, &client, &employer);
    let stranger = Address::generate(&env);
    let result = client.try_mark_paid(&stranger, &run_id, &first, &bytes(&env, 9));
    assert_eq!(result, Err(Ok(Error::WrongEmployer)));
    let status = client.status(&run_id);
    assert_eq!(status.unpaid, vec![&env, first, bytes(&env, 2)]);
}

#[test]
fn marking_an_unknown_line_fails() {
    let (env, client, employer) = setup();
    let (run_id, _, _) = open_two_lines(&env, &client, &employer);
    let result = client.try_mark_paid(&employer, &run_id, &bytes(&env, 7), &bytes(&env, 9));
    assert_eq!(result, Err(Ok(Error::LineMissing)));
}

#[test]
fn status_of_a_run_that_was_never_opened_fails() {
    let (_env, client, _employer) = setup();
    let result = client.try_status(&99);
    assert_eq!(result, Err(Ok(Error::RunMissing)));
}

#[test]
fn open_run_rejects_duplicate_line_ids() {
    let (env, client, employer) = setup();
    let line = bytes(&env, 1);
    let result = client.try_open_run(
        &employer,
        &String::from_str(&env, "December 2026"),
        &vec![&env, line.clone(), line],
        &vec![&env, bytes(&env, 11), bytes(&env, 12)],
    );
    assert_eq!(result, Err(Ok(Error::BadLines)));
}

#[test]
fn a_run_stays_readable_after_ledgers_pass_and_keeps_its_lifetime() {
    let (env, client, employer) = setup();
    let (run_id, first, second) = open_two_lines(&env, &client, &employer);

    env.as_contract(&client.address, || {
        assert_eq!(
            env.storage().persistent().get_ttl(&DataKey::Run(run_id)),
            TTL_EXTEND_TO
        );
    });

    env.ledger().with_mut(|ledger| {
        ledger.sequence_number = 100_000 + 1_000;
    });

    let status = client.status(&run_id);
    assert_eq!(status.unpaid, vec![&env, first.clone(), second.clone()]);

    env.as_contract(&client.address, || {
        assert_eq!(
            env.storage().persistent().get_ttl(&DataKey::Run(run_id)),
            TTL_EXTEND_TO - 1_000
        );
    });

    // Remaining life is still above the threshold, so a write leaves the TTL alone.
    client.mark_paid(&employer, &run_id, &first, &bytes(&env, 9));
    env.as_contract(&client.address, || {
        assert_eq!(
            env.storage().persistent().get_ttl(&DataKey::Run(run_id)),
            TTL_EXTEND_TO - 1_000
        );
    });

    // Drop remaining life to the threshold, then a write extends it again.
    env.ledger().with_mut(|ledger| {
        ledger.sequence_number = 100_000 + TTL_EXTEND_TO - TTL_THRESHOLD + 1;
    });
    client.mark_paid(&employer, &run_id, &second, &bytes(&env, 8));
    env.as_contract(&client.address, || {
        assert_eq!(
            env.storage().persistent().get_ttl(&DataKey::Run(run_id)),
            TTL_EXTEND_TO
        );
    });
}

#[test]
fn mark_paid_without_the_employer_signature_fails() {
    let env = Env::default();
    let contract_id = env.register(PayRunContract, ());
    let client = PayRunContractClient::new(&env, &contract_id);
    let employer = Address::generate(&env);
    env.mock_all_auths();
    let (run_id, first, _) = open_two_lines(&env, &client, &employer);

    env.set_auths(&[]);
    let result = client.try_mark_paid(&employer, &run_id, &first, &bytes(&env, 9));
    assert!(result.is_err());
}
