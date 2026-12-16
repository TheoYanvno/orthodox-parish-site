// Youth accounts a parent creates: the same checks as tools/accounts.py.
// In the demo nothing is stored for the password; on a real site only a salted hash is kept on the server.
const USERNAME = /^[a-z][a-z0-9_.]{2,19}$/;
const COMMON = new Set(['password', 'password1', '12345678', '123456789', 'qwerty123', 'iloveyou', 'letmein1', 'jesus123', 'orthodox']);

export function ageOn(birthdate, today = new Date()) {
  const before = today.getMonth() < birthdate.getMonth() || (today.getMonth() === birthdate.getMonth() && today.getDate() < birthdate.getDate());
  return today.getFullYear() - birthdate.getFullYear() - (before ? 1 : 0);
}

export function checkChild({ username, password, confirm, birthdate }, today = new Date(), taken = new Set(), minAge = 13, maxAge = 17) {
  const problems = [];
  const name = (username || '').trim().toLowerCase();
  if (!USERNAME.test(name)) problems.push('The username needs 3 to 20 letters, numbers, dots or underscores, starting with a letter.');
  else if (taken.has(name)) problems.push('That username is taken. Try another.');
  if ((password || '').length < 8) problems.push('The password needs at least 8 characters.');
  else if (COMMON.has(password.toLowerCase()) || (name && password.toLowerCase().includes(name))) problems.push('Choose a password that is harder to guess (not a common word or the username).');
  if (password !== confirm) problems.push("The two passwords don't match.");
  if (!birthdate) problems.push("Add the child's date of birth.");
  else {
    const age = ageOn(birthdate, today);
    if (age < minAge) problems.push(`Youth accounts are for ages ${minAge} to ${maxAge}.`);
    else if (age > maxAge) problems.push(`At ${age}, they can create their own account.`);
  }
  return problems;
}
