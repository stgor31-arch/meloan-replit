// @vitest-environment jsdom
import React from "react";
import {screen, fireEvent,waitFor} from "@testing-library/react";
import {describe,it,vi} from "vitest";
import {renderWithQueryClient} from "@/test/render";
import BorrowerLogin from "./login";
import {getBorrowerDeviceStatus,unlockBorrowerPin} from "@/lib/borrower-device-api";
const go=vi.fn();
vi.mock("wouter",async()=>({...await vi.importActual<typeof import("wouter")>("wouter"),useLocation:()=>["/borrower/login",go] as const}));
vi.mock("@/lib/borrower-device-api",()=>({getBorrowerDeviceStatus:vi.fn(),unlockBorrowerPin:vi.fn(),unlockBorrowerPasskey:vi.fn(),canUsePlatformPasskey:vi.fn(async()=>false),revokeBorrowerDevice:vi.fn()}));
vi.mock("@/components/layout",()=>({MobileLayout:({children}:{children:React.ReactNode})=><main>{children}</main>}));
describe("remembered borrower login",()=>{
 it("asks for only the PIN on an enrolled device, and opens the loan only after server success",async()=>{
   vi.mocked(getBorrowerDeviceStatus).mockResolvedValue({enabled:true,remembered:true,authenticated:false,enrollmentAvailable:false,hasPasskey:false});
   vi.mocked(unlockBorrowerPin).mockResolvedValue({loanId:"loan"});
   renderWithQueryClient(<BorrowerLogin/>);
   const pin=await screen.findByLabelText("PIN из шести цифр");
   expect(screen.queryByLabelText("Код приглашения")).not.toBeInTheDocument();
   fireEvent.change(pin,{target:{value:"749263"}});
   fireEvent.click(screen.getByRole("button",{name:"Войти"}));
   await waitFor(()=>expect(unlockBorrowerPin).toHaveBeenCalledWith("749263"));
   await waitFor(()=>expect(go).toHaveBeenCalledWith("/borrower/overview"));
   expect(JSON.stringify(localStorage)).not.toContain("749263");
 });
});
