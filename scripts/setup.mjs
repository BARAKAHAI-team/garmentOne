import { copyFileSync, constants } from 'node:fs';
for (const file of ['backend/.env', 'frontend/.env.local']) {
  try {
    copyFileSync(file + '.example', file, constants.COPYFILE_EXCL);
    console.log('Created ' + file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('Kept existing ' + file);
  }
}
