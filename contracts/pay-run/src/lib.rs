#![no_std]

//! Paybook run record.
//!
//! The contract stores hashed line IDs, paid status, and amount commitments.
//! It does not store plain salaries, and it cannot see whether a confidential
//! transfer happened. `mark_paid` only records that the employer marked a line.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, Address, BytesN, Env, String, Vec,
};

const TTL_THRESHOLD: u32 = 100_000;
const TTL_EXTEND_TO: u32 = 500_000;

#[contract]
pub struct PayRunContract;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    RunMissing = 1,
    LineMissing = 2,
    AlreadyPaid = 3,
    BadLines = 4,
    WrongEmployer = 5,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    NextRun,
    Run(u32),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Line {
    pub id: BytesN<32>,
    pub commitment: BytesN<32>,
    pub paid: bool,
    pub tx_hash: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Run {
    pub employer: Address,
    pub period: String,
    pub lines: Vec<Line>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RunStatus {
    pub paid: Vec<BytesN<32>>,
    pub unpaid: Vec<BytesN<32>>,
}

#[contractimpl]
impl PayRunContract {
    pub fn open_run(
        env: Env,
        employer: Address,
        period: String,
        line_ids: Vec<BytesN<32>>,
        commitments: Vec<BytesN<32>>,
    ) -> Result<u32, Error> {
        employer.require_auth();
        if line_ids.is_empty() || line_ids.len() != commitments.len() {
            return Err(Error::BadLines);
        }
        if has_duplicate_ids(&line_ids) {
            return Err(Error::BadLines);
        }

        let run_id = next_run_id(&env);
        let mut lines = Vec::new(&env);
        let zero = BytesN::from_array(&env, &[0; 32]);
        for i in 0..line_ids.len() {
            lines.push_back(Line {
                id: line_ids.get(i).unwrap(),
                commitment: commitments.get(i).unwrap(),
                paid: false,
                tx_hash: zero.clone(),
            });
        }

        let run = Run {
            employer,
            period,
            lines,
        };
        env.storage().persistent().set(&DataKey::Run(run_id), &run);
        bump(&env, run_id);
        Ok(run_id)
    }

    pub fn mark_paid(
        env: Env,
        employer: Address,
        run_id: u32,
        line_id: BytesN<32>,
        tx_hash: BytesN<32>,
    ) -> Result<(), Error> {
        employer.require_auth();
        let mut run = load_run(&env, run_id)?;
        if run.employer != employer {
            return Err(Error::WrongEmployer);
        }

        let mut found = false;
        let mut lines = Vec::new(&env);
        for i in 0..run.lines.len() {
            let mut line = run.lines.get(i).unwrap();
            if line.id == line_id {
                if line.paid {
                    return Err(Error::AlreadyPaid);
                }
                line.paid = true;
                line.tx_hash = tx_hash.clone();
                found = true;
            }
            lines.push_back(line);
        }
        if !found {
            return Err(Error::LineMissing);
        }

        run.lines = lines;
        env.storage().persistent().set(&DataKey::Run(run_id), &run);
        bump(&env, run_id);
        Ok(())
    }

    pub fn status(env: Env, run_id: u32) -> Result<RunStatus, Error> {
        let run = load_run(&env, run_id)?;
        let mut paid = Vec::new(&env);
        let mut unpaid = Vec::new(&env);
        for i in 0..run.lines.len() {
            let line = run.lines.get(i).unwrap();
            if line.paid {
                paid.push_back(line.id);
            } else {
                unpaid.push_back(line.id);
            }
        }
        Ok(RunStatus { paid, unpaid })
    }
}

fn next_run_id(env: &Env) -> u32 {
    let current = env
        .storage()
        .instance()
        .get(&DataKey::NextRun)
        .unwrap_or(0u32);
    let next = current + 1;
    env.storage().instance().set(&DataKey::NextRun, &next);
    next
}

fn load_run(env: &Env, run_id: u32) -> Result<Run, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Run(run_id))
        .ok_or(Error::RunMissing)
}

fn has_duplicate_ids(line_ids: &Vec<BytesN<32>>) -> bool {
    for i in 0..line_ids.len() {
        let left = line_ids.get(i).unwrap();
        for j in (i + 1)..line_ids.len() {
            if left == line_ids.get(j).unwrap() {
                return true;
            }
        }
    }
    false
}

fn bump(env: &Env, run_id: u32) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage()
        .persistent()
        .extend_ttl(&DataKey::Run(run_id), TTL_THRESHOLD, TTL_EXTEND_TO);
}

mod test;
