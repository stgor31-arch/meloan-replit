import {describe,it,expect} from "vitest";
import {mayLinkVk,isFreshAccountAuth,vkEndpoints} from "./account-link";
describe("VK linking and fresh account authentication",()=>{
 it("only binds an unused VK id to the current account and refuses replacement",()=>{
  expect(mayLinkVk("a",null,undefined,"vk1")).toBe(true);
  expect(mayLinkVk("a",null,"b","vk1")).toBe(false);
  expect(mayLinkVk("a","vk2",undefined,"vk1")).toBe(false);
  expect(mayLinkVk("a","vk1","a","vk1")).toBe(true);
 });
 it("requires a recent, non-future authentication timestamp",()=>{
  expect(isFreshAccountAuth(1000,1001)).toBe(true);
  expect(isFreshAccountAuth(1000,601001)).toBe(false);
  expect(isFreshAccountAuth(1001,1000)).toBe(false);
  expect(isFreshAccountAuth(undefined,1000)).toBe(false);
 });
 it("uses the current official VK ID domain",()=>expect(Object.values(vkEndpoints).every(x=>new URL(x).hostname==="id.vk.ru")).toBe(true));
});
