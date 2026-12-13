-- Supabase production scheduler. Run only after v3; 15:00 UTC is 00:00 KST.
begin;
set local lock_timeout='3s';
set local statement_timeout='25s';
create extension if not exists pg_cron;
select cron.schedule('o51-expire-free-sp','0 15 * * *','select ocean51_history_20261213.expire_sp();');
do $$ begin
 if (select count(*) from cron.job where jobname='o51-expire-free-sp' and active and schedule='0 15 * * *')<>1
 then raise exception 'Check expiration scheduler'; end if;
end $$;
select 'O51_CRON_CHECKED' as scheduler;
commit;
