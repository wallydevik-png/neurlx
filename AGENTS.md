<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Paper arena domain modules must never import custody or transaction execution modules; shared market orchestration passes read-only observations to the arena.
- Paper cycles persist with a per-user optimistic revision under a database lock, so overlapping cron ticks cannot double-fill orders or evolve twice.
- Live and paper exits share a pure decision function; new live entry/exit safeguards are opt-in and never disable existing protections.
- Database migrations are authored in supabase/migrations and applied using the platform migration tool; its Drizzle journal and development tooling must remain intact because the platform requires them.
- Seed/evolved paper bots use an arena-only equity-percentage daily loss cap; Control keeps the live cap to preserve its fixed benchmark without loosening live protections.
