import { zipSync, strToU8 } from 'fflate'

export function createProjectNotesZip(projectName: string, notes: string) {
  return zipSync({
    'README.txt': strToU8(`${projectName}\n\n${notes}\n`),
  })
}
