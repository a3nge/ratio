-- Menus : chaque repas est composé d'éléments (« Nuggets », « Pâtes › Spaghetti »), montrés en photo dans une assiette
alter table public.meals add column if not exists items jsonb;
comment on column public.meals.items is 'Éléments du repas, affichés en photo dans une assiette : [{ n: nom, p: famille, img: photo choisie }]';
