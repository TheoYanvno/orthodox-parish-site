// Who may use which chat room: the same rules as tools/chat_access.py, from parish.json "chat".
import parish from '../data/parish.json';

export function ageOn(birthdate, today = new Date()) {
  let age = today.getFullYear() - birthdate.getFullYear();
  const before = today.getMonth() < birthdate.getMonth()
    || (today.getMonth() === birthdate.getMonth() && today.getDate() < birthdate.getDate());
  return before ? age - 1 : age;
}

// Returns 'post', 'monitor' (read and remove only) or 'none'. A member of another parish, visiting this
// parish's website with their account, gets none of this parish's rooms (src/lib/transfer.ts).
export function access(room, person, today = new Date(), chat = parish.chat, site = parish.shortName) {
  if (!person.approved || person.paused || person.deactivated) return 'none'; // paused or closed by a guardian or moderator
  if (person.home && site && person.home !== site) return 'none';
  const age = ageOn(person.birthdate, today);
  // The Trunk: the parish's clergy only (the caller passes clergy: true for a priest or deacon of this parish).
  if (room === 'trunk') return person.clergy && age >= chat.adultMinAge ? 'post' : 'none';
  if (room === 'network') return age >= chat.adultMinAge ? 'post' : 'none';
  if (room === 'youth') {
    if (age >= chat.youth.minAge && age <= chat.youth.maxAge) return person.parentConsent ? 'post' : 'none';
    if (person.youthLeader && age >= chat.adultMinAge && chat.youthMonitors !== false) return 'monitor';
  }
  return 'none';
}
