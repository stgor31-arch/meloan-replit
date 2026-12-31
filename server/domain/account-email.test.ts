import {describe,it,expect} from "vitest";
import {normalizeLoginEmail, emailCodeHash, sessionBinding, emailCode, isLegacyEmailEligible, EMAIL_CODE_TTL_MS} from "./account-email";
describe("account e-mail login",()=>{
 it("normalizes addresses while rejecting invalid ones",()=>{
   expect(normalizeLoginEmail(" Example@Example.RU ")).toBe("example@example.ru");
   expect(normalizeLoginEmail("not-email")).toBeNull();
 });
 it("generates six digits and binds the HMAC to challenge and browser",()=>{
   const code=emailCode(); expect(code).toMatch(/^\d{6}$/);
   const one=emailCodeHash("challenge",code,"pepper");
   expect(one).toMatch(/^[a-f0-9]{64}$/); expect(one).not.toContain(code);
   expect(emailCodeHash("other",code,"pepper")).not.toBe(one);
   expect(sessionBinding("one","pepper")).not.toBe(sessionBinding("two","pepper"));
   expect(EMAIL_CODE_TTL_MS).toBe(600000);
 });
 it("allows only a legacy provider-attested Yandex address, not arbitrary existing profiles",()=>{
   expect(isLegacyEmailEligible({yandexId:"y",email:"a@b.ru"})).toBe(true);
   expect(isLegacyEmailEligible({yandexId:null,email:"a@b.ru"})).toBe(false);
   expect(isLegacyEmailEligible({yandexId:"y",email:null})).toBe(false);
 });
});
