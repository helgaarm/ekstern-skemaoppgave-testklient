import { newTask, normalizeUuid } from '../../shared/task.js';
import { validateResource } from '../../server/fhir.js';

// Lokal demonstrasjon: bygger og validerer Task, men sender aldri nettverkskall.
const businessId = normalizeUuid('a12ddff2-5dc5-4eb3-8f20-76cc180e2135');
const task = newTask(businessId);
task.code.text = 'Fyll ut testskjema før avtalen';
task.description = 'Åpne det syntetiske skjemaet hos testleverandøren.';
task.instantiatesUri = 'https://skjema.example.invalid/start?ref=demo-73';
task.owner.identifier.value = '00000000000'; // Ubrukelig plassholder; aldri send denne.
task.contained[0].name = 'Eksempelavsender i test';
task.restriction.period.end = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

const errors = validateResource(task).filter(issue => issue.severity === 'error');
if (errors.length) throw new Error(errors.map(issue => issue.path).join(', '));
console.log(JSON.stringify(task, null, 2));
