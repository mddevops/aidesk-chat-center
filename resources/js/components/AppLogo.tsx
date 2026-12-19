import {cn} from '@/lib/utils';

/** Dealershtab mark: flat, no container and no rounding. */
export function AppLogo({className}: {className?: string}) {
    return <svg className={cn('size-8 shrink-0', className)} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="#156ef5" fillRule="evenodd" d="M0 0h69l31 31v69H31L0 69zm10.8 11h29.2c18.2 0 30.8 15.2 30.8 34 0 18.8-12.6 34-30.8 34H10.8z"/></svg>;
}