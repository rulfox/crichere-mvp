"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { blockedOn } from "@/lib/account";
import { appApi, type BlockedPerson } from "@/lib/client/app-api";
import { FlowFailed, FlowLoading } from "./FlowPage";
import { Ic } from "./Ic";
import { ShellNav } from "./ShellNav";
import { useSnack } from "./Snack";

/**
 * Blocked people (W7 blocked-notif-states; app ModerationUi.kt BlockedPeopleScreen): each person with
 * when they were blocked and Unblock; "{name} unblocked" offers Undo, which blocks them again.
 */
export function BlockedPeople() {
  const [list, setList] = useState<BlockedPerson[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const { snack, show } = useSnack();

  const fetchList = () => appApi.blocks().then((r) => (r.ok ? setList(r.data) : setFailed(true)));
  useEffect(() => {
    fetchList();
  }, []);
  function load() {
    setFailed(false);
    fetchList();
  }

  async function unblock(p: BlockedPerson) {
    const id = p.userId;
    if (!id || busy.has(id)) return;
    setBusy((s) => new Set(s).add(id));
    const r = await appApi.block(id, false);
    setBusy((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    if (!r.ok) return show(`Couldn't unblock. ${(p.name ?? "They").split(" ")[0]} is still blocked.`);
    setList((l) => (l ?? []).filter((x) => x.userId !== id));
    show(`${p.name ?? "This person"} unblocked`, {
      ms: 6000,
      action: {
        label: "Undo",
        run: async () => {
          const again = await appApi.block(id, true);
          if (again.ok) setList((l) => [p, ...(l ?? []).filter((x) => x.userId !== id)]);
        },
      },
    });
  }

  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content w7 asmain" id="main">
        <div className="flowbar asbar">
          <Link className="backbtn" href="/profile" aria-label="Back">
            <Ic name="arrow_back" />
          </Link>
          <h1>Blocked people</h1>
        </div>
        <div className="wrap asw bpw">
          <div className="lfact">
            <Link className="txtact" href="/profile">
              <Ic name="arrow_back" />
              My profile
            </Link>
          </div>
          <h1 className="h-screen lfh">Blocked people</h1>
          {failed ? (
            <FlowFailed onRetry={load} />
          ) : list === null ? (
            <FlowLoading />
          ) : list.length === 0 ? (
            <div className="bpempty">
              <Ic name="block" className="big" />
              <h2>No one is blocked</h2>
              <p className="lead">To block someone, open ⋮ on their row in any league roster.</p>
            </div>
          ) : (
            <div className="bpbody">
              <div className="card">
                {list.map((p) => (
                  <div className="brow2" key={p.userId}>
                    <span className="nav44">
                      <Ic name="person" />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="t">{p.name ?? "Unnamed user"}</div>
                      <div className="s">{blockedOn(p.blockedAt)}</div>
                    </div>
                    {p.userId && busy.has(p.userId) ? (
                      <span className="spin g" style={{ width: 18, height: 18 }} role="status" aria-label="Unblocking" />
                    ) : (
                      <button type="button" className="spill o" onClick={() => unblock(p)} aria-label={`Unblock ${p.name ?? "this person"}`}>
                        Unblock
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="disc bpnote">Their photo and uploads are hidden from you. They aren&apos;t told, and their names still appear in leagues you share.</p>
            </div>
          )}
        </div>
      </main>
      {snack}
    </div>
  );
}
