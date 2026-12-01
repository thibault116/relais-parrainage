// One absolute deadline shared by the private UI and checkout authorization.
export const blackFridayEndsAt = "2026-12-04T23:59:00+01:00";
export const blackFridayDeadline = Date.parse(blackFridayEndsAt);
export function blackFridayRemaining(now=Date.now()) {
 const seconds=Math.max(0,Math.floor((blackFridayDeadline-now)/1000));
 return {days:Math.floor(seconds/86400),hours:Math.floor(seconds%86400/3600),minutes:Math.floor(seconds%3600/60),seconds:seconds%60,expired:now>=blackFridayDeadline};
}
