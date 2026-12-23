import type { Project } from '../core/doc';

/** Ajratadigan narsa bormi: kamida bitta koʻcha yoki bino. Alohida fayl: menyu faqat shuni soʻraydi, model va oyna tugma bosilganda yuklanadi */
export const qatlamBor = (doc: Pick<Project, 'streets' | 'buildings'>): boolean => doc.streets.some(s => s.axis.length > 1) || doc.buildings.some(b => b.floors > 0);
