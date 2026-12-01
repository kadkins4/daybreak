-- The coffee shop Mode: a Journey that goes nowhere. It has no destination
-- and no heading, where a flight has exactly one of the two.

alter table public.journeys drop constraint journeys_mode_check;
alter table public.journeys
  add constraint journeys_mode_check
  check (mode in ('airplane', 'coffee_shop'));

alter table public.journeys drop constraint journeys_check;
alter table public.journeys
  add constraint journeys_route_fits_mode
  check (
    case
      when mode = 'airplane'
        then (destination is null) = (outbound_heading is not null)
      else destination is null and outbound_heading is null
    end
  );
