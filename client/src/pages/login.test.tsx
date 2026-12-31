// @vitest-environment jsdom
import React from "react";
import {screen,fireEvent,waitFor} from "@testing-library/react";
import {describe,it,vi,expect} from "vitest";
import {renderWithQueryClient} from "@/test/render";
import LoginPage from "./login";
import {getAccountMethods,getAuthProviders,requestEmailCode} from "@/lib/account-access-api";
vi.mock("@/hooks/use-auth",()=>({useAuth:()=>({user:null,isLoading:false})}));
vi.mock("@/lib/account-access-api",()=>({getAccountMethods:vi.fn(),getAuthProviders:vi.fn(),requestEmailCode:vi.fn(),verifyEmailCode:vi.fn(),authenticateAccountPasskey:vi.fn(),supportsAccountPasskeys:()=>false}));
describe("first-time e-mail login",()=>{
 it("shows enabled e-mail and hides unconfigured VK",async()=>{
  vi.mocked(getAccountMethods).mockResolvedValue({email:true,passkey:false});vi.mocked(getAuthProviders).mockResolvedValue({yandex:true,vk:false});
  vi.mocked(requestEmailCode).mockResolvedValue({expiresInMinutes:10});
  renderWithQueryClient(<LoginPage/>);
  const email=await screen.findByLabelText("E-mail");
  expect(screen.queryByRole("button",{name:"Войти через VK ID"})).not.toBeInTheDocument();
  fireEvent.change(email,{target:{value:"test@example.ru"}});
  fireEvent.click(screen.getByRole("button",{name:"Получить код"}));
  await waitFor(()=>expect(requestEmailCode).toHaveBeenCalledWith("test@example.ru"));
  expect(await screen.findByLabelText("Код из письма")).toBeInTheDocument();
 });
});
