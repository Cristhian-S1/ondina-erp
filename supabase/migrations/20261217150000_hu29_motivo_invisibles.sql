-- OND-w76.10.1: a loss reason made only of other invisible characters (ZWNJ, ZWJ, soft
-- hyphen, Hangul filler, Braille blank) is also blank. Same signature, so grants are kept.
create or replace function private.motivo_merma_vacio(p_motivo text)
returns boolean language sql immutable set search_path = '' as $$
    select p_motivo is null
        or p_motivo ~ U&'^[[:space:]\00A0\00AD\200B\200C\200D\2060\FEFF\3164\2800]*$';
$$;
