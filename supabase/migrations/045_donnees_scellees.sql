-- Ratio — Données scellées : Personnes (Outils d'autiste), RIB, bénéficiaires et cartes.
-- Leur contenu est chiffré sur ton appareil avec la clé de ton coffre (code ou Face ID) avant d'arriver ici.
-- Supabase ne garde qu'une colonne « sealed » illisible ; les autres colonnes reçoivent une valeur neutre.
-- Au prochain déverrouillage dans l'appli, les fiches et RIB déjà enregistrés en clair sont scellés à leur tour.

alter table public.people add column if not exists sealed text;
alter table public.people_links add column if not exists sealed text;
alter table public.people_inquiries add column if not exists sealed text;
alter table public.people_notes add column if not exists sealed text;
alter table public.people_rules add column if not exists sealed text;
alter table public.payees add column if not exists sealed text;
alter table public.bank_cards add column if not exists sealed text;

-- Les valeurs neutres doivent passer les contraintes existantes
alter table public.bank_cards drop constraint if exists bank_cards_last4_check;
