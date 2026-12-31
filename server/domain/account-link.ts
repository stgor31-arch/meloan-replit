export const VK_AUTH_TTL_MS=10*60_000;
export const vkEndpoints={
 authorize:"https://id.vk.ru/authorize",
 token:"https://id.vk.ru/oauth2/auth",
 userInfo:"https://id.vk.ru/oauth2/user_info",
} as const;
export function isFreshAccountAuth(timestamp:unknown,now=Date.now()):boolean{
 return typeof timestamp==="number"&&Number.isFinite(timestamp)&&now>=timestamp&&now-timestamp<VK_AUTH_TTL_MS;
}
export function mayLinkVk(userId:string,currentVkId:string|null,ownerOfVkId:string|undefined,newVkId:string):boolean{
 return !!userId&&!!newVkId&&(!currentVkId||currentVkId===newVkId)&&(!ownerOfVkId||ownerOfVkId===userId);
}
