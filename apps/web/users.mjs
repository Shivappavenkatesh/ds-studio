// Manage DS Studio accounts from the command line. The server picks up changes without a restart.
//
//   npm.cmd run web:user -- add <name>      new account with a random password, shown once
//   npm.cmd run web:user -- reset <name>    new random password (signs that person out everywhere)
//   npm.cmd run web:user -- remove <name>   delete the account (signs them out)
//   npm.cmd run web:user -- list            usernames and when each password last changed
//
// People change their own password in DS Studio: Profile (Settings in the sidebar, or click your name).
import { findUser, randomPassword, readUsers, removeUser, setPassword, usersFile, validName } from './accounts.mjs';

const [cmd, name] = process.argv.slice(2);
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

if (cmd === 'list') {
  const users = readUsers();
  if (!users.length) console.log(`No accounts yet (${usersFile}).`);
  for (const u of users) console.log(`${u.name.padEnd(24)} password changed ${new Date(u.changed).toISOString().slice(0, 16).replace('T', ' ')}`);
} else if (cmd === 'add' || cmd === 'reset') {
  if (!name || !validName(name.toLowerCase())) fail('Give a username: 2–32 characters, lowercase letters, digits, dot, dash or underscore.');
  const exists = !!findUser(name);
  if (cmd === 'add' && exists) fail(`${name} already exists. Use reset to give it a new password.`);
  if (cmd === 'reset' && !exists) fail(`No account called ${name}.`);
  const password = randomPassword();
  setPassword(name, password);
  console.log(`${cmd === 'add' ? 'Account created' : 'Password reset'}: ${name.toLowerCase()}`);
  console.log(`Password: ${password}`);
  console.log('Shown once. Pass it on privately; they can change it in DS Studio under Profile (Settings in the sidebar, or click your name).');
} else if (cmd === 'remove') {
  if (!name) fail('Give the username to remove.');
  if (!removeUser(name)) fail(`No account called ${name}.`);
  console.log(`Removed ${name.toLowerCase()}.`);
} else {
  fail('Usage: npm.cmd run web:user -- add <name> | reset <name> | remove <name> | list');
}
