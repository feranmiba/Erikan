export type Route =
  | "home"
  | "book"
  | "join"
  | "run"
  | "auditor"
  | "payslip"
  | "activity"
  | "settings"
  | "person"
  | "how"
  | "limits"
  | "missing";

export type ParsedRoute = {
  route: Route;
  invitePayload: string;
  personId: string;
};

export function parseHash(hash = window.location.hash): ParsedRoute {
  const path = hash.replace(/^#\/?/, "");
  if (path === "" || path === "home") return { route: "home", invitePayload: "", personId: "" };
  if (path === "book") return { route: "book", invitePayload: "", personId: "" };
  if (path === "join") return { route: "join", invitePayload: "", personId: "" };
  if (path.startsWith("join/i/")) {
    return { route: "join", invitePayload: path.slice("join/i/".length), personId: "" };
  }
  if (path === "run") return { route: "run", invitePayload: "", personId: "" };
  if (path === "auditor") return { route: "auditor", invitePayload: "", personId: "" };
  if (path === "payslip") return { route: "payslip", invitePayload: "", personId: "" };
  if (path === "activity") return { route: "activity", invitePayload: "", personId: "" };
  if (path === "settings") return { route: "settings", invitePayload: "", personId: "" };
  if (path === "how") return { route: "how", invitePayload: "", personId: "" };
  if (path === "limits") return { route: "limits", invitePayload: "", personId: "" };
  if (path.startsWith("person/")) {
    const personId = path.slice("person/".length);
    return { route: personId ? "person" : "missing", invitePayload: "", personId };
  }
  return { route: "missing", invitePayload: "", personId: "" };
}

export function titleFor(route: Route, personName?: string): string {
  if (route === "home") return "Home, EriKan";
  if (route === "join") return "Join, EriKan";
  if (route === "run") return "This run, EriKan";
  if (route === "auditor") return "Auditor, EriKan";
  if (route === "payslip") return "Payslip, EriKan";
  if (route === "activity") return "Activity, EriKan";
  if (route === "settings") return "Settings, EriKan";
  if (route === "person") return personName ? `${personName}, EriKan` : "Not in the book, EriKan";
  if (route === "how") return "How a run works, EriKan";
  if (route === "limits") return "Limits, EriKan";
  if (route === "missing") return "Not in EriKan, EriKan";
  return "The book, EriKan";
}
