"""Youth accounts: a parent signs in with their own account and creates a username and password for
each child aged 13 to 17. Teens cannot sign themselves up. The child's account is linked to the parent's,
and the home parish still approves it. The site applies the same checks (src/lib/accounts.ts).

On a real site the password is stored only as a salted hash on the server; nobody can read it back.
"""

from __future__ import annotations

import re
from datetime import date

USERNAME = re.compile(r"^[a-z][a-z0-9_.]{2,19}$")
COMMON = {"password", "password1", "12345678", "123456789", "qwerty123", "iloveyou", "letmein1", "jesus123", "orthodox"}


def age_on(birthdate: date, today: date) -> int:
    return today.year - birthdate.year - ((today.month, today.day) < (birthdate.month, birthdate.day))


def check_child(username: str, password: str, confirm: str, birthdate: date | None, today: date,
                taken: set[str], min_age: int = 13, max_age: int = 17) -> list[str]:
    """What is wrong with a child account a parent is creating (an empty list means it is fine)."""
    problems = []
    name = username.strip().lower()
    if not USERNAME.match(name):
        problems.append("The username needs 3 to 20 letters, numbers, dots or underscores, starting with a letter.")
    elif name in taken:
        problems.append("That username is taken. Try another.")
    if len(password) < 8:
        problems.append("The password needs at least 8 characters.")
    elif password.lower() in COMMON or (name and name in password.lower()):
        problems.append("Choose a password that is harder to guess (not a common word or the username).")
    if password != confirm:
        problems.append("The two passwords don't match.")
    if birthdate is None:
        problems.append("Add the child's date of birth.")
    else:
        age = age_on(birthdate, today)
        if age < min_age:
            problems.append(f"Youth accounts are for ages {min_age} to {max_age}.")
        elif age > max_age:
            problems.append(f"At {age}, they can create their own account.")
    return problems
