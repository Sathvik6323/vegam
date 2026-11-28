'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listRepos, listChapters, installRepo, updateRepo, deleteRepo, exportBackupJson, importBackupJson } from '../lib/db';
import { getSetting, setSetting } from '../lib/db';
import { updateStreak, todayStr } from '../lib/streak';
import type { RepoRecord, ChapterRecord } from '../lib/db';

export default function Home() {
  const [repos, setRepos] = useState<RepoRecord[]>([]);
  const [chapters, setChapters] = useState<ChapterRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [elo, setElo] = useState(1200);
  const [hearts, setHearts] = useState(5);
  const [dueCount, setDueCount] = useState(0);
  const [repoUrl, setRepoUrl] = useState('');
  const [msg, setMsg] = useState('');

  const refresh = async () => {
    setRepos(await listRepos());
    setChapters(await listChapters());
    const s = await getSetting<any>('streak');
    setStreak(s?.count || 0);
    setElo((await getSetting<number>('elo')) || 1200);
    const h = await getSetting<any>('hearts');
    setHearts(h?.count ?? 5);
    // due count
    const { getDueCards } = await import('../lib/db');
    const cards = await getDueCards(Math.floor(Date.now()/86400000));
    const nowDays = Math.floor(Date.now() / 86400000);
    setDueCount(cards.filter((c: any) => !c.fsrs || c.fsrs.state === 0 || nowDays >= (c.fsrs.last_review||0)+(c.fsrs.scheduled_days||0)).length);
  };

  useEffect(() => { refresh(); }, []);

  const handleInstall = async () => {
    setMsg('Installing…');
    try {
      await installRepo(repoUrl);
      setMsg('Installed successfully');
      setRepoUrl('');
      await refresh();
    } catch (e: any) { setMsg('Error: ' + (e?.message || e)); console.error(e); }
  };

  const handleBackupExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'vyuha-backup.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      await importBackupJson(text);
      setMsg('Restored');
      await refresh();
    } catch (err: any) { setMsg(err.message || 'restore failed'); }
  };

  const mastery = (ch: ChapterRecord) => {
    // placeholder mastery: 0 until telemetry wired
    return 0;
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-200">
      <header className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
        <h1 className="text-xl font-bold text-emerald-400">Vyuha</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-amber-400">🔥 {streak}</span>
          <span className="text-slate-300">Elo {elo}</span>
          <span className="text-red-400">♥ {hearts}</span>
          <Link href="/play?mode=daily" className="rounded bg-slate-700 px-3 py-1">Daily Bug Hunt</Link>
          <Link href="/play?mode=rush" className="rounded bg-slate-700 px-3 py-1">Puzzle Rush</Link>
          <Link href="/play?mode=review" className="rounded bg-slate-700 px-3 py-1">Review ({dueCount})</Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {msg && <div className="mb-4 text-sm text-emerald-300">{msg}</div>}

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Installed Chapters</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {chapters.map((ch) => (
              <div key={ch.key} className="bg-[#131A26] rounded-lg p-4 border border-slate-700">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold">{ch.title}</div>
                    <div className="text-xs text-slate-400">{ch.category} · {ch.difficulty} · ~{ch.estimated_minutes}m</div>
                  </div>
                  <Link href={`/play?mode=chapter&key=${encodeURIComponent(ch.key)}`} className="rounded bg-emerald-600 px-3 py-1 text-sm text-white">Play</Link>
                </div>
                <div className="mt-3 h-2 bg-slate-800 rounded">
                  <div className="h-2 bg-emerald-500 rounded" style={{ width: `${mastery(ch)}%` }} />
                </div>
                <div className="mt-1 text-xs text-slate-500">Mastery {mastery(ch)}%</div>
              </div>
            ))}
            {chapters.length === 0 && <div className="text-slate-500">No chapters installed.</div>}
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Repository Manager</h2>
          <div className="flex gap-2 mb-4">
            <input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="Repository URL (index.json)" className="flex-1 rounded bg-[#131A26] border border-slate-700 px-3 py-2 text-sm" />
            <button onClick={() => { console.log('install clicked', repoUrl); handleInstall(); }} className="rounded bg-emerald-600 px-4 py-2 text-sm text-white cursor-pointer hover:bg-emerald-700 transition-colors">Install</button>
          </div>
          <div className="flex flex-col gap-2">
            {repos.map((r) => (
              <div key={r.repo_id} className="flex items-center justify-between bg-[#131A26] rounded p-3 border border-slate-700 text-sm">
                <div>
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-xs text-slate-400">{r.repo_id} · v{r.version}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={async () => { await updateRepo(r.repo_id); await refresh(); }} className="rounded bg-slate-700 px-3 py-1 text-xs">Update</button>
                  <button onClick={async () => { await deleteRepo(r.repo_id); await refresh(); }} className="rounded bg-red-700 px-3 py-1 text-xs text-white">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Backup</h2>
          <div className="flex gap-3">
            <button onClick={handleBackupExport} className="rounded bg-slate-700 px-4 py-2 text-sm">Export JSON</button>
            <label className="rounded bg-slate-700 px-4 py-2 text-sm cursor-pointer">
              Import JSON
              <input type="file" accept="application/json" className="hidden" onChange={handleBackupImport} />
            </label>
          </div>
        </section>
      </main>
    </div>
  );
}
