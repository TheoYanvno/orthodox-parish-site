# What to do when something goes wrong

A short plan for the parish server, for whoever looks after it. Keep a printed copy with the parish office.

## Who to call

| Role | Who | How to reach them |
|---|---|---|
| Looks after the server | (your name) | (your phone and email) |
| Rector of each parish | from the parish's sign-up form | |
| Safeguarding person of each parish | from the parish settings | |
| Outside safeguarding contact (the diocese) | from the parish settings | |

## 1. The site is down or very slow

1. Check `https://api.yourdomain.org/api/health`. It should say `{"ok": true}`.
2. In the Lightsail console, open the server and choose **Connect using SSH**.
3. `sudo systemctl status parish-server` shows whether it's running; `sudo journalctl -u parish-server -n 100` shows its last messages.
4. `sudo systemctl restart parish-server` restarts it. If the disk is full (`df -h`), delete old files under `/var/log`.
5. The public pages stay up on GitHub Pages even when the server is down; only sign-in, the chat and the parish office stop.
6. Tell the parishes affected, in one short email, what happened and when it was fixed.

## 2. Data was lost or damaged

1. Stop the server: `sudo systemctl stop parish-server`.
2. Backups are in `/var/lib/parish/backups`, one a night for 14 nights. Choose the newest one from before the problem.
3. `sudo parish-admin restore /var/lib/parish/backups/parish-YYYYMMDD-HHMMSS.db`. The damaged database is kept as `parish.before-restore.db`.
4. Start it again: `sudo systemctl start parish-server`, and check a few pages.
5. If the server itself is gone, create a new one from Lightsail's daily snapshot (**Snapshots → Create new instance**) and move the fixed IP address to it.
6. Anything added between the backup and the restore is lost. Tell the parishes what to re-enter.

**Test this every three months**: restore last night's backup on your own computer (`python -m server restore FILE` with `DATABASE_URL=sqlite:///test.db`) and check it opens.

## 3. Someone may have broken in, or a password leaked

1. Change the password of the account involved, or close it in the parish office.
2. Sign everyone out: in SSH, `sudo -u parish sqlite3 /var/lib/parish/parish.db "DELETE FROM sessions"`.
3. If it was a clergy or office account, check it has two-step sign-in on.
4. Look at the activity log (parish office) and the archive openings (Safeguarding page) for anything unusual.
5. If members' personal information may have been seen by someone who shouldn't have, tell the rector the same day. Florida law (section 501.171) requires telling affected people within 30 days when certain personal information is exposed; ask a lawyer if unsure.
6. Write down what happened, when, and what was done.

## 4. A safeguarding concern about the system itself

For example, a report or concern that seems to have gone missing, or someone seeing something they shouldn't.

1. Tell the parish's safeguarding person and the outside safeguarding contact. Not the person involved.
2. Don't delete anything. Reports and concerns can't be deleted in the system anyway; make a backup now (`sudo parish-admin backup`) and keep it.
3. If a child may be in danger, call 911 or the Florida Abuse Hotline (1-800-962-2873) first. That comes before fixing anything.

## 5. Afterwards

Within a week, write a short note: what happened, how it was found, what was done, and what will change so it doesn't happen again. Share it with the rectors of the parishes affected.

## Before the first parish goes live

- [ ] An independent security and safeguarding review of the server and the chat.
- [ ] A test restore of a backup, written down with the date.
- [ ] Every clergy and office account has two-step sign-in on (the server requires it).
- [ ] Each parish has named its safeguarding person and outside contact.
- [ ] A short training session with each parish's clergy and office staff.
- [ ] A pilot with a priest, staff, a few members and newcomers who have never been to an Orthodox service.
