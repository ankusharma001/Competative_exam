insert into public.exams (name, category, sort_order) values
  ('JEE Advanced', 'Engineering', 9),
  ('SSC CHSL', 'SSC', 10),
  ('SBI PO', 'Banking', 11),
  ('CDS', 'Defence', 12),
  ('CTET', 'Teaching', 13),
  ('UGC NET', 'Higher Education', 14),
  ('CAT', 'Management', 15),
  ('GATE', 'Engineering', 16),
  ('CUET', 'Undergraduate Entrance', 17)
on conflict (name) do nothing;

insert into public.subjects (exam_id, name, sort_order)
select e.id, v.subject, v.ord
from (values
  ('JEE Advanced', 'Physics', 1),
  ('JEE Advanced', 'Chemistry', 2),
  ('JEE Advanced', 'Mathematics', 3),
  ('SSC CHSL', 'English Language', 1),
  ('SSC CHSL', 'General Intelligence', 2),
  ('SSC CHSL', 'Quantitative Aptitude', 3),
  ('SSC CHSL', 'General Awareness', 4),
  ('SBI PO', 'English Language', 1),
  ('SBI PO', 'Quantitative Aptitude', 2),
  ('SBI PO', 'Reasoning Ability', 3),
  ('SBI PO', 'General / Economy / Banking Awareness', 4),
  ('CDS', 'English', 1),
  ('CDS', 'General Knowledge', 2),
  ('CDS', 'Elementary Mathematics', 3),
  ('CTET', 'Child Development and Pedagogy', 1),
  ('CTET', 'Language I', 2),
  ('CTET', 'Language II', 3),
  ('CTET', 'Mathematics', 4),
  ('CTET', 'Environmental Studies', 5),
  ('UGC NET', 'Paper 1: Teaching and Research Aptitude', 1),
  ('UGC NET', 'Paper 2: Subject Specific', 2),
  ('CAT', 'Verbal Ability and Reading Comprehension', 1),
  ('CAT', 'Data Interpretation and Logical Reasoning', 2),
  ('CAT', 'Quantitative Ability', 3),
  ('GATE', 'General Aptitude', 1),
  ('GATE', 'Engineering Mathematics', 2),
  ('GATE', 'Core Subject', 3),
  ('CUET', 'Languages', 1),
  ('CUET', 'Domain Subjects', 2),
  ('CUET', 'General Test', 3)
) as v(exam, subject, ord)
join public.exams e on e.name = v.exam
on conflict (exam_id, name) do nothing;
