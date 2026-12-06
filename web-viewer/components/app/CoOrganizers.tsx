"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { appApi, type LeagueRole, type RoleLookup } from "@/lib/client/app-api";
import { initials } from "@/lib/auction";
import { leaguePath } from "@/lib/league-detail";
import { groupPhone, sanitizePhone, toE164 } from "@/lib/phone";
import { Dialog } from "./Dialog";
import { Ic } from "./Ic";
import { ShellNav } from "./ShellNav";

export type RolesLeague = { id: string; name: string; organizerUserId: string; coOrganizers: LeagueRole[] };
type Notice = { title: string; body: string };

const lookupErrorFor = (code: string) =>
  code === "RATE_LIMIT_EXCEEDED" ? "Too many lookups. Try again in a few minutes." : "Couldn't look up that number. Check your connection and try again.";

function grantErrorFor(code: string, name: string | null): Notice {
  if (code === "ROLE_ALREADY_GRANTED") return { title: "Already a co-organizer.", body: `${name ?? "This user"} already has access to this league.` };
  if (code === "CANNOT_GRANT_ROLE_TO_ORGANIZER") return { title: "That's the league's organizer.", body: "They already have full access." };
  return { title: "Couldn't grant access.", body: "Check your connection and try again." };
}

function rolesOf(raw: unknown): LeagueRole[] {
  const list = (raw as { coOrganizers?: LeagueRole[] } | null)?.coOrganizers;
  return Array.isArray(list) ? list : [];
}

/**
 * Manage co-organizers (W5 boards roles-phone, roles-desktop, roles-states; app ManageRolesScreen.kt +
 * ManageRolesViewModel.kt): look a person up by phone, grant after a confirmation, revoke per row.
 * Every change shows the league the server sends back. A co-organizer removing themselves leaves.
 */
export function CoOrganizers({ league: initial, me }: { league: RolesLeague; me: string }) {
  const router = useRouter();
  const uid = useId();
  const [roles, setRoles] = useState<LeagueRole[]>(initial.coOrganizers);
  const [phone, setPhone] = useState("");
  const [focus, setFocus] = useState(false);
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState<RoleLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState<Notice | null>(null);
  const [revoking, setRevoking] = useState<Set<string>>(new Set());
  const [revokeError, setRevokeError] = useState<Notice | null>(null);
  const [confirmGrant, setConfirmGrant] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<LeagueRole | null>(null);
  const back = leaguePath(initial.id);

  async function lookup() {
    if (!phone || looking) return;
    const e164 = toE164(phone);
    setFound(null);
    setGrantError(null);
    if (!e164) {
      setLookupError("Enter a valid 10-digit mobile number.");
      return;
    }
    setLooking(true);
    setLookupError(null);
    const r = await appApi.lookupRole(initial.id, e164);
    setLooking(false);
    if (r.ok) setFound(r.data);
    else if (r.error.status === 404) setLookupError("No user found with that phone number.");
    else setLookupError(lookupErrorFor(r.error.code));
  }

  async function grant() {
    if (!found?.userId || granting) return;
    setGranting(true);
    setGrantError(null);
    const r = await appApi.grantRole(initial.id, found.userId);
    setGranting(false);
    if (r.ok) {
      setRoles(rolesOf(r.data));
      setPhone("");
      setFound(null);
    } else setGrantError(grantErrorFor(r.error.code, found.name ?? null));
  }

  async function revoke(role: LeagueRole) {
    const id = role.id;
    if (!id || revoking.has(id)) return;
    setRevoking((s) => new Set(s).add(id));
    setRevokeError(null);
    const r = await appApi.revokeRole(initial.id, id);
    setRevoking((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    setPendingRevoke(null);
    if (r.ok) {
      const next = rolesOf(r.data);
      // Removed yourself: nothing here is yours to manage any more (app accessRevoked).
      if (role.userId === me && initial.organizerUserId !== me) {
        router.replace(back);
        return;
      }
      setRoles(next);
    } else if (r.error.status === 404) {
      // Someone else already revoked it: refresh the list.
      const fresh = await appApi.league(initial.id);
      if (fresh.ok) setRoles(rolesOf(fresh.data));
    } else setRevokeError({ title: "Couldn't revoke access.", body: "Check your connection and try again." });
  }

  const showLabel = focus || phone !== "";
  const self = pendingRevoke?.userId === me;

  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content w5 asmain" id="main">
        <div className="flowbar asbar">
          <Link className="backbtn" href={back} aria-label="Back">
            <Ic name="arrow_back" />
          </Link>
          <h1 id={`${uid}-t`}>Manage Co-Organizers</h1>
        </div>
        <div className="wrap asw">
          <div className="lfact">
            <Link className="txtact" href={back}>
              <Ic name="arrow_back" />
              {initial.name}
            </Link>
          </div>
          <h1 className="h-screen lfh">Manage co-organizers</h1>
          <div className="rlbody">
            <p className="lead rllead">A co-organizer can do everything you can do for this league.</p>
            <form
              className="rllook"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                lookup();
              }}
            >
              <div className={lookupError ? "fld form err" : focus ? "fld form act" : "fld form"}>
                {showLabel && (
                  <label className="lb" htmlFor={`${uid}-ph`}>
                    Phone number
                  </label>
                )}
                <div className="box">
                  <input
                    id={`${uid}-ph`}
                    className="v"
                    value={groupPhone(phone)}
                    placeholder={showLabel ? undefined : "Phone number"}
                    aria-label="Phone number"
                    inputMode="tel"
                    autoComplete="off"
                    aria-invalid={lookupError ? true : undefined}
                    aria-describedby={lookupError ? `${uid}-perr` : undefined}
                    onFocus={() => setFocus(true)}
                    onBlur={() => setFocus(false)}
                    onChange={(e) => {
                      setPhone(sanitizePhone(e.target.value));
                      setFound(null);
                      setLookupError(null);
                      setGrantError(null);
                    }}
                  />
                  {lookupError && <Ic name="error" className="errc" />}
                </div>
                {lookupError && (
                  <div className="sup" id={`${uid}-perr`}>
                    {lookupError}
                  </div>
                )}
              </div>
              <button type="submit" className="btn out rlbtn" disabled={!phone || looking} aria-busy={looking}>
                {looking && <span className="spin g" style={{ width: 16, height: 16 }} aria-hidden="true" />}
                {looking ? "Looking up…" : "Look up"}
              </button>
            </form>

            {found && (
              <div className="found">
                <span className="rav">{initials(found.name ?? "Unnamed user")}</span>
                <span className="t">Found: {found.name ?? "Unnamed user"}</span>
                <button type="button" className="spill f" onClick={() => setConfirmGrant(true)} disabled={granting} aria-busy={granting}>
                  {granting ? "Granting…" : "Grant"}
                </button>
              </div>
            )}
            {grantError && (
              <div className="notice err rlnote" role="alert">
                <Ic name="error" />
                <div className="nb">
                  {grantError.title} {grantError.body}
                </div>
              </div>
            )}

            <h2 className="sh">Current co-organizers</h2>
            {revokeError && (
              <div className="notice err rlnote rlnote2" role="alert">
                <Ic name="error" />
                <div className="nb">
                  {revokeError.title} {revokeError.body}
                </div>
              </div>
            )}
            {roles.length === 0 ? (
              <p className="lead rlnone">No co-organizers yet.</p>
            ) : (
              <div className="summary roles">
                {roles.map((role) => {
                  const name = role.name ?? "Unnamed user";
                  const isMe = role.userId === me;
                  const busy = role.id !== undefined && revoking.has(role.id) && !isMe;
                  const photo = !role.deleted && !role.photoRemoved ? role.photoUrl : null;
                  return (
                    <div className="r" key={role.id}>
                      <span className="rav">
                        {initials(name)}
                        {photo && <img src={photo} alt="" loading="lazy" />}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="t">
                          {name}
                          {isMe && <span className="rlyou"> (you)</span>}
                        </div>
                      </div>
                      {busy ? (
                        <span className="rlbusy" role="status">
                          <span className="spin g" style={{ width: 18, height: 18 }} aria-hidden="true" />
                          Revoking…
                        </span>
                      ) : (
                        <button type="button" className="spill r" onClick={() => setPendingRevoke(role)} aria-label={`Revoke ${name}`}>
                          Revoke
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {confirmGrant && found && (
        <Dialog
          title="Grant co-organizer access?"
          onClose={() => setConfirmGrant(false)}
          actions={
            <>
              <button type="button" onClick={() => setConfirmGrant(false)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmGrant(false);
                  grant();
                }}
              >
                Grant
              </button>
            </>
          }
        >
          <p>
            {found.name ?? "This user"} will be able to do everything you can do for {initial.name}.
          </p>
        </Dialog>
      )}

      {pendingRevoke && (
        <Dialog
          title={self ? "Remove your own access?" : `Revoke ${pendingRevoke.name ?? "this co-organizer"}?`}
          onClose={() => setPendingRevoke(null)}
          actions={
            <>
              <button type="button" onClick={() => setPendingRevoke(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="danger"
                disabled={self && pendingRevoke.id !== undefined && revoking.has(pendingRevoke.id)}
                onClick={() => {
                  const role = pendingRevoke;
                  if (!self) setPendingRevoke(null);
                  revoke(role);
                }}
              >
                {self ? (pendingRevoke.id !== undefined && revoking.has(pendingRevoke.id) ? "Removing…" : "Remove me") : "Revoke"}
              </button>
            </>
          }
        >
          <p>
            {self
              ? `You'll stop being a co-organizer of ${initial.name.trim() || "this league"} right away. You won't be able to edit the league or run the auction. Only an organizer can add you back.`
              : "They'll lose co-organizer access to this league right away."}
          </p>
        </Dialog>
      )}
    </div>
  );
}
