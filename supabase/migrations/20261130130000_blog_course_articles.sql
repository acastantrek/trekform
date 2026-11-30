-- Course articles ("Curso oficial de X en <ciudad>") written with the panel's dedicated editor
-- (/panel/articulos-cursos). They are ordinary blog_posts rows, so they show up in /blog with
-- no extra public query; course_article holds the editor's structured fields (course, city,
-- key facts, sections) so the article can be reopened and regenerated. A non-null value also
-- tells the public page to append the fixed phone-lines block at the end of the article.
--
-- RLS needs no change: the existing blog_posts policies (public read of published rows, admin
-- write) already cover a new column.

alter table public.blog_posts add column if not exists course_article jsonb;

comment on column public.blog_posts.course_article is
  'Structured fields from the panel course-article editor; null for regular blog posts.';

create index if not exists blog_posts_course_article_idx
  on public.blog_posts ((course_article is not null));
