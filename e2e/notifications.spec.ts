import { settledAudit, openPage } from "./motion.helpers";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const branchId = "00000000-0000-0000-0000-000000000002";
async function fixture(page: Page, role: "ADMIN" | "DISPATCHER" | "COACH") {
 let fail = false;
 let rows = Array.from({length:21}, (_, index) => ({id:`notice-${index}`, branchId, title:`Событие ${index + 1}`, message:"Проверьте следующий шаг в кабинете.", href:`/${role.toLowerCase()}/profile`, createdAt:"2026-10-21T08:30:00Z", readAt:index === 20 ? "2026-10-21T09:00:00Z" : null as string | null}));
 await page.addInitScript(({ role, branchId }) => {localStorage.setItem("football-crm:user", JSON.stringify({ email:"qa@example.test",roles:[role],accessToken:"fixture" }));localStorage.setItem("admin.branch",JSON.stringify({ branchId,branchName:"Центральный" }));}, {role,branchId});
 await page.route("**/*", async route => {
  if (!["fetch","xhr"].includes(route.request().resourceType())) return route.continue();
  const url = new URL(route.request().url()); const path = url.pathname.replace(/^\/api/, "");
  if(path.startsWith("/notifications")) {
   expect(url.searchParams.get("role")).toBe(role);
   if(path === "/notifications/unread-count") return route.fulfill({json:{count:rows.filter(row=>!row.readAt).length}});
   if(path.endsWith("/read-all")){rows=rows.map(row=>({...row,readAt:new Date().toISOString()}));return route.fulfill({status:200,body:""});}
   if(path.endsWith("/read")){const id=path.split("/")[2];rows=rows.map(row=>row.id===id?{...row,readAt:new Date().toISOString()}:row);return route.fulfill({status:200,body:""});}
   if(fail) return route.fulfill({status:503,json:{message:"Unavailable"}});
   const filtered=rows.filter(row=>url.searchParams.get("unreadOnly")!=="true"||!row.readAt);const page=Number(url.searchParams.get("page"));
   return route.fulfill({json:{content:filtered.slice(page*20,page*20+20),totalElements:filtered.length,totalPages:Math.ceil(filtered.length/20),unreadCount:rows.filter(row=>!row.readAt).length}});
  }
  let json:unknown = {};
  if(path==="/auth/access") json={permissions:["CRM_READ","SCHEDULE_READ","COACH_SESSIONS_READ"]};
  else if(path==="/admin/branches"||path==="/dispatcher/branch")json={branches:[{branchId,name:"Центральный",active:true}]};
  else if(path.endsWith("/notification-settings"))json={todaySessions:true,overdueReports:true,scheduleChanges:true,leadReminders:true,paymentAlerts:true};
  else if(path.endsWith("/profile"))json={firstName:"QA",lastName:"Сотрудник",email:"qa@example.test",phone:"+77001112233",status:"ACTIVE",branches:[],permissions:[],responsibilities:[],groups:[]};
  return route.fulfill({json});
 });
 return {setFail:(value:boolean)=>{fail=value;}};
}
for (const role of ["ADMIN","DISPATCHER","COACH"] as const) {
 test(`${role}: inbox filters, pagination, mark all and keyboard access`,async({page})=>{
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));await fixture(page,role);await openPage(page, `/${role.toLowerCase()}/profile`);
  await page.getByRole("button",{name:/^Уведомления/}).click();const panel=page.getByRole("dialog",{name:"Уведомления"});await expect(panel.getByRole("heading",{name:"Событие 1",exact:true})).toBeVisible();await expect(panel.getByRole("listitem")).toHaveCount(20);
  await panel.getByRole("button",{name:"Далее",exact:true}).click();await expect(panel.getByRole("heading",{name:"Событие 21",exact:true})).toBeVisible();
  await panel.getByRole("radio",{name:"Непрочитанные"}).click();await expect(panel.getByRole("listitem")).toHaveCount(20);
  await panel.getByRole("button",{name:"Прочитано",exact:true}).first().click();await expect(panel.getByRole("listitem")).toHaveCount(19);
  await panel.getByRole("button",{name:"Прочитать все",exact:true}).click();await expect(panel.getByText("Все уведомления прочитаны")).toBeVisible();
  const audit=await settledAudit(page, () => new AxeBuilder({page}).include('[role="dialog"]').withTags(["wcag2a","wcag2aa"]).analyze());expect(audit.violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await page.keyboard.press("Escape");await expect(panel).toBeHidden();await expect(page.getByRole("button",{name:/^Уведомления/})).toBeFocused();expect(errors).toEqual([]);
 });
}
test("notification loading failure can be retried without losing the panel",async({page})=>{
 const f=await fixture(page,"ADMIN");f.setFail(true);await openPage(page, "/admin/profile");await page.getByRole("button",{name:/^Уведомления/}).click();const panel=page.getByRole("dialog",{name:"Уведомления"});await expect(panel.getByRole("alert")).toContainText("Не удалось загрузить");f.setFail(false);await panel.getByRole("button",{name:"Повторить",exact:true}).click();await expect(panel.getByRole("heading",{name:"Событие 1",exact:true})).toBeVisible();
});
