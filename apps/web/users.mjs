// Manage DS Studio accounts from the command line. The server picks up changes without a restart.
//
//   npm.cmd run web:user -- add <name> [role]   new account with a random password, shown once (role: designer if left out)
//   npm.cmd run web:user -- role <name> <role>  change someone's role: owner, admin, ds-lead, designer, developer, account-lead, viewer
//   npm.cmd run web:user -- reset <name>    new random password (signs that person out everywhere)
//   npm.cmd run web:user -- remove <name>   delete the account (signs them out)
//   npm.cmd run web:user -- list            usernames, roles and when each password last changed
//
// People change their own password in DS Studio: Profile (Settings in the sidebar, or click your name).
import { findUser, logPeople, randomPassword, readUsers, removeUser, setPassword, updateUser, usersFile, validName } from './accounts.mjs';
import { DEFAULT_ROLE, ROLES, isRole, roleOf } from './src/roles.ts';

const [cmd, name, roleArg] = process.argv.slice(2);
const ROLE_IDS = ROLES.map((r) => r.id).join(', ');
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

if (cmd === 'list') {
  const users = readUsers();
  if (!users.length) console.log(`No accounts yet (${usersFile}).`);
  for (const u of users) console.log(`${u.name.padEnd(24)} ${roleOf(u.role).label.padEnd(20)} password changed ${new Date(u.changed).toISOString().slice(0, 16).replace('T', ' ')}`);
} else if (cmd === 'add' || cmd === 'reset') {
  if (!name || !validName(name.toLowerCase())) fail('Give a username: 2–32 characters, lowercase letters, digits, dot, dash or underscore.');
  const exists = !!findUser(name);
  if (cmd === 'add' && exists) fail(`${name} already exists. Use reset to give it a new password.`);
  if (cmd === 'reset' && !exists) fail(`No account called ${name}.`);
  if (cmd === 'add' && roleArg !== undefined && !isRole(roleArg)) fail(`Roles: ${ROLE_IDS}.`);
  const password = randomPassword();
  setPassword(name, password);
  if (cmd === 'add') {
    updateUser(name, { role: roleArg ?? DEFAULT_ROLE });
    logPeople('command line', `Added ${name.toLowerCase()} as ${roleOf(roleArg ?? DEFAULT_ROLE).label}`);
  }
  console.log(`${cmd === 'add' ? 'Account created' : 'Password reset'}: ${name.toLowerCase()}`);
  console.log(`Password: ${password}`);
  console.log('Shown once. Pass it on privately; they can change it in DS Studio under Profile (Settings in the sidebar, or click your name).');
} else if (cmd === 'role') {
  if (!name || !findUser(name)) fail(`No account called ${name ?? ''}.`);
  if (!isRole(roleArg)) fail(`Give a role: ${ROLE_IDS}.`);
  const before = roleOf(findUser(name).role).label;
  updateUser(name, { role: roleArg });
  logPeople('command line', `Changed ${name.toLowerCase()} from ${before} to ${roleOf(roleArg).label}`);
  console.log(`${name.toLowerCase()} is now ${roleOf(roleArg).label}.`);
} else if (cmd === 'remove') {
  if (!name) fail('Give the username to remove.');
  if (!removeUser(name)) fail(`No account called ${name}.`);
  console.log(`Removed ${name.toLowerCase()}.`);
} else {
  fail('Usage: npm.cmd run web:user -- add <name> [role] | role <name> <role> | reset <name> | remove <name> | list');
}
