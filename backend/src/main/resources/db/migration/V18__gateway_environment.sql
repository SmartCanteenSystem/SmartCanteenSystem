-- Pre-V18 Razorpay attempts were exclusively Test Mode.
create table gateway_environment (
    singleton boolean primary key check (singleton),
    mode text not null check (mode in ('test','live'))
);
insert into gateway_environment(singleton,mode)
select true,'test' where exists (select 1 from payments where method='RAZORPAY');
