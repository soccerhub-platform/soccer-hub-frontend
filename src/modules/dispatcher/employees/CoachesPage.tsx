import EmployeeCard from "./EmployeeCard";
import { SearchInput, toolbarClass, paginationClass, SummaryStrip, MetricCard, PageShell, SectionCard } from "../ui/DispatcherPresentation";
import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus, RefreshCw } from "lucide-react";
import { ApiError, apiClient, getApiErrorMessage } from "../../../shared/api";
import { businessDate } from "../../../shared/business-time";
import { formatPhoneInput, isValidFormattedPhone, normalizePhoneForSubmit } from "../../../shared/phone";
import { Button, EmptyState, ErrorState, Input, LoadingState, ModalShell, NativeSelect, PageHeader, Textarea } from "../../../shared/ui";
import { Field, FieldError, FieldGroup, FieldLabel } from "../../../shared/ui/shadcn/field";
import { useDispatcherScope } from "../company/DispatcherScope";
import { companyParams, dateLabel } from "../company/company.api";
import EmployeePermissions from "./EmployeePermissions";
import CoachInvitationDialog, { type CoachInvitation } from "../../../shared/CoachInvitationDialog";
interface Coach {id:string;firstName:string;lastName:string;email:string|null;phone:string;birthDate:string|null;specialization?:string;bio?:string;active:boolean;workStatus:string}
interface Employee {profile:Coach;branchIds:string[];manageable:boolean}
interface CoachCreateOutput {id:string;invitation:CoachInvitation}
interface InvitationTarget {coachId:string;phone:string;invitation?:CoachInvitation}
interface Page {content:Employee[];totalElements:number;totalPages:number}
const blank=()=>({firstName:"",lastName:"",email:"",phone:"",birthDate:"",specialization:"",bio:"",branchId:""});
export default function CoachesPage({categoryTabs}: {categoryTabs?: React.ReactNode}) {
 const {branchId,branches,ready}=useDispatcherScope();const queryClient=useQueryClient();
 const [search,setSearch]=useState("");const [debounced,setDebounced]=useState("");const [pagination,setPagination]=useState({key:"",page:0});
 const key=JSON.stringify([branchId,debounced]);const page=pagination.key===key?pagination.page:0;
 const query=useQuery(["dispatcher","employees-coaches",key,page],()=>apiClient.get<Page>(`/dispatcher/coach?${companyParams({branchId,search:debounced,page,size:25})}`),{enabled:ready});
 const [selected,setSelected]=useState<Employee|null>(null);const [editor,setEditor]=useState<"new"|Coach|null>(null);const [form,setForm]=useState(blank);
 const [attempted,setAttempted]=useState(false);const [pending,setPending]=useState(false);const [error,setError]=useState("");const [password,setPassword]=useState("");const [permissions,setPermissions]=useState<Coach|null>(null);
 const [invitationTarget,setInvitationTarget]=useState<InvitationTarget|null>(null);
 const [fieldErrors,setFieldErrors]=useState<{email?:string;phone?:string}>({});
 const [statusTarget,setStatusTarget]=useState<Coach|null>(null);const [resetTarget,setResetTarget]=useState<Coach|null>(null);const [assignment,setAssignment]=useState("");
 useEffect(()=>{const timer=setTimeout(()=>setDebounced(search.trim()),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{setSelected(null);setAssignment("");},[branchId]);
 useEffect(()=>{if(query.isSuccess && page>0 && page>=(query.data?.totalPages || 0))setPagination({key,page:Math.max(0,(query.data?.totalPages || 1)-1)});},[query.isSuccess,query.data?.totalPages,key,page]);
 const branchName=(id:string)=>branches.find(b=>b.branchId===id)?.name || "Филиал другой компании";
 const refresh=async()=>{await queryClient.invalidateQueries(["dispatcher","employees-coaches"]);};
 const openEditor=(coach?:Coach)=>{setSelected(null);setEditor(coach || "new");setAttempted(false);setError("");setFieldErrors({});setForm(coach?{firstName:coach.firstName,lastName:coach.lastName,email:coach.email || "",phone:formatPhoneInput(coach.phone),birthDate:coach.birthDate || "",specialization:coach.specialization || "",bio:coach.bio || "",branchId:""}:{...blank(),branchId:branches.find(b=>b.branchId===branchId && b.active)?.branchId || branches.find(b=>b.active)?.branchId || ""});};
 const errors={
  firstName:form.firstName.trim()?"":"Укажите имя",
  lastName:form.lastName.trim()?"":"Укажите фамилию",
  email:fieldErrors.email || (!form.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())?"":"Укажите корректный email"),
  phone:fieldErrors.phone || (isValidFormattedPhone(form.phone)?"":"Укажите телефон в формате +7 777 123 45 67"),
  birthDate:!form.birthDate || form.birthDate<businessDate()?"":"Укажите дату рождения в прошлом",
  branchId:editor==="new" && !form.branchId?"Выберите филиал":"",
 };
 const save=async()=>{
  if(pending)return;
  setAttempted(true);
  if(Object.values(errors).some(Boolean))return;
  setPending(true);
  setError("");
  try {
   const payload={
    ...form,
    firstName:form.firstName.trim(),
    lastName:form.lastName.trim(),
    email:form.email.trim().toLowerCase() || null,
    phone:normalizePhoneForSubmit(form.phone),
    birthDate:form.birthDate || null,
    branchId:form.branchId || undefined,
   };
   if(editor==="new"){
    const result=await apiClient.post<CoachCreateOutput>("/dispatcher/coach",payload);
    setInvitationTarget({coachId:result.id,phone:payload.phone,invitation:result.invitation});
   } else if(editor){
    await apiClient.put(`/dispatcher/coach/${editor.id}`,payload);
   }
   setEditor(null);
   toast.success("Сотрудник сохранён");
   await refresh();
  }catch(reason){
   if(reason instanceof ApiError && reason.fields){
    setFieldErrors({email:reason.fields.email,phone:reason.fields.phone});
   }
   setError(getApiErrorMessage(reason,"Не удалось сохранить сотрудника"));
  }finally{
   setPending(false);
  }
 };
 const mutate=async(action:()=>Promise<unknown>,done:()=>void)=>{if(pending)return;setPending(true);try {await action();done();await refresh();}catch(reason){toast.error(getApiErrorMessage(reason));}finally{setPending(false);}};
 const assign=async(id:string,add:boolean)=>{if(!selected)return;await mutate(()=>add?apiClient.put(`/dispatcher/coach/${selected.profile.id}/branches/${id}`):apiClient.delete(`/dispatcher/coach/${selected.profile.id}/branches/${id}`),()=>{setSelected(null);setAssignment("");toast.success("Назначение обновлено");});};
 return <PageShell><PageHeader title={categoryTabs?"Сотрудники":"Тренеры"} description="Управляйте командой, доступом и назначениями в филиалы." actions={<Button disabled={!ready || !branches.some(b=>b.active)} onClick={()=>openEditor()}><Plus data-icon="inline-start" />Добавить тренера</Button>} />
  <SummaryStrip label="Тренеры в выбранной области">
    <MetricCard title="Тренеры" value={query.data?.totalElements || 0} loading={!ready || query.isLoading || query.isError} note="С учётом области и поиска" />
    <MetricCard title="На странице" value={query.data?.content.length || 0} loading={!ready || query.isLoading || query.isError} note="С учётом поиска" />
    <MetricCard title="Доступ активен" value={query.data?.content.filter(e=>e.profile.active).length || 0} loading={!ready || query.isLoading || query.isError} note="На текущей странице" />
    <MetricCard title="Без филиала" value={query.data?.content.filter(e=>!e.branchIds.length).length || 0} loading={!ready || query.isLoading || query.isError} note="На текущей странице" tone={query.data?.content.some(e=>!e.branchIds.length)?"warning":"neutral"} />
  </SummaryStrip>
  <SectionCard flush>
    {categoryTabs}
    <div className={toolbarClass}>
      <SearchInput id="coach-search" aria-label="Поиск тренеров" value={search} maxLength={200} placeholder="Имя, email, телефон…" onChange={e=>setSearch(e.target.value)} />
      <span role="status" className="ml-auto text-xs tabular-nums text-muted-foreground">{query.isError?"Данные недоступны":query.isLoading || !ready?"Загрузка…":`Найдено: ${query.data?.totalElements || 0}`}</span>
      <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Обновить тренеров" disabled={!ready || query.isFetching} onClick={()=>void query.refetch()}><RefreshCw className="h-3.5 w-3.5" /></Button>
    </div>
    <div className="p-4 sm:p-5">
      {!ready || query.isLoading ? <LoadingState label="Загрузка сотрудников…" /> : query.isError ? <ErrorState message={getApiErrorMessage(query.error,"Не удалось загрузить тренеров")} onRetry={()=>void query.refetch()} /> : !query.data?.content.length ? <EmptyState title="Тренеры не найдены" description="Добавьте сотрудника или измените поиск и область просмотра." action={search ? <Button variant="secondary" onClick={()=>setSearch("")}>Сбросить поиск</Button> : <Button variant="secondary" disabled={!branches.some(b=>b.active)} onClick={()=>openEditor()}>Добавить тренера</Button>} /> :
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{query.data.content.map(employee=><EmployeeCard key={employee.profile.id} name={`${employee.profile.firstName} ${employee.profile.lastName}`} role={employee.profile.specialization || "Тренер"} email={employee.profile.email} phone={employee.profile.phone} active={employee.profile.active} branches={employee.branchIds.map(branchName)} manageable={employee.manageable} onOpen={()=>{setSelected(employee);setAssignment("");}} onEdit={()=>openEditor(employee.profile)} onPermissions={()=>setPermissions(employee.profile)} />)}</div>
      }
    </div>
    {query.isSuccess && Boolean(query.data?.content.length) && <div className={paginationClass}>
      <span>{page*25+1}–{Math.min((page+1)*25,query.data!.totalElements)} из {query.data!.totalElements}</span>
      <div className="flex items-center gap-3"><Button size="sm" variant="secondary" disabled={page===0 || query.isFetching} onClick={()=>setPagination({key,page:page-1})}>Назад</Button><span>Страница {page+1} из {query.data!.totalPages}</span><Button size="sm" variant="secondary" disabled={page+1>=query.data!.totalPages || query.isFetching} onClick={()=>setPagination({key,page:page+1})}>Далее</Button></div>
    </div>}
  </SectionCard>
  {editor && <ModalShell title={editor==="new"?"Добавить тренера":"Редактировать тренера"} description={editor==="new"?"Укажите имя, фамилию и телефон. После создания передайте тренеру одноразовую ссылку для установки пароля.":"Данные сотрудника компании"} placement="right" maxWidthClassName="max-w-lg" closeDisabled={pending} onClose={()=>setEditor(null)} footer={<div className="flex justify-end gap-2"><Button disabled={pending} variant="secondary" onClick={()=>setEditor(null)}>Отмена</Button><Button form="coach-editor" type="submit" disabled={pending}>{pending?"Сохранение…":"Сохранить"}</Button></div>}><form id="coach-editor" onSubmit={e=>{e.preventDefault();void save();}}><FieldGroup>
   {([ ["firstName","Имя","text"],["lastName","Фамилия","text"],["phone","Телефон","tel"],["email","Email (необязательно)","email"],["birthDate","Дата рождения (необязательно)","date"],["specialization","Специализация","text"] ] as const).map(([name,label,type])=><Field key={name} data-invalid={attempted && Boolean(name in errors && errors[name as keyof typeof errors])}><FieldLabel htmlFor={`coach-${name}`}>{label}{["firstName","lastName","phone"].includes(name)?" *":""}</FieldLabel><Input id={`coach-${name}`} type={type} value={form[name]} disabled={pending} maxLength={name==="phone"?16:name==="specialization"?200:100} aria-invalid={attempted && Boolean(name in errors && errors[name as keyof typeof errors])} onChange={e=>{setFieldErrors(current=>({...current,[name]:undefined}));setForm({...form,[name]:name==="phone"?formatPhoneInput(e.target.value):e.target.value});}} /><FieldError>{attempted && name in errors?errors[name as keyof typeof errors]:""}</FieldError></Field>)}
   {editor==="new" && <Field data-invalid={attempted && Boolean(errors.branchId)}><FieldLabel htmlFor="coach-branch">Филиал *</FieldLabel><NativeSelect id="coach-branch" value={form.branchId} disabled={pending} onChange={e=>setForm({...form,branchId:e.target.value})}><option value="">Выберите филиал</option>{branches.filter(b=>b.active).map(b=><option key={b.branchId} value={b.branchId}>{b.name}</option>)}</NativeSelect><FieldError>{attempted?errors.branchId:""}</FieldError></Field>}
   <Field><FieldLabel htmlFor="coach-bio">О сотруднике</FieldLabel><Textarea id="coach-bio" value={form.bio} maxLength={5000} disabled={pending} onChange={e=>setForm({...form,bio:e.target.value})} /></Field>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </FieldGroup></form></ModalShell>}
  {selected && <ModalShell title={`${selected.profile.firstName} ${selected.profile.lastName}`} description="Тренер компании" placement="right" maxWidthClassName="max-w-xl" closeDisabled={pending} onClose={()=>setSelected(null)}>
   <div className="flex flex-col gap-5"><SectionCard title="Контакты"><p>{selected.profile.email || "Email не указан"}</p><p className="mt-2 text-sm">{selected.profile.phone}</p><p className="mt-2 text-sm text-muted-foreground">Дата рождения: {dateLabel(selected.profile.birthDate)}</p></SectionCard>
   {!selected.manageable && <p className="text-sm text-muted-foreground">Сотрудник также связан с другой компанией. Изменение общей учётной записи недоступно.</p>}
   <div className="flex flex-wrap gap-2"><Button disabled={!selected.manageable || pending} variant="secondary" onClick={()=>openEditor(selected.profile)}>Редактировать</Button><Button disabled={!selected.manageable || pending} variant="secondary" onClick={()=>{setPermissions(selected.profile);setSelected(null);}}>Права доступа</Button><Button disabled={!selected.manageable || pending} variant="secondary" onClick={()=>{setStatusTarget(selected.profile);setSelected(null);}}>{selected.profile.active?"Отключить доступ":"Включить доступ"}</Button><Button disabled={!selected.manageable || pending} variant="secondary" onClick={()=>{setInvitationTarget({coachId:selected.profile.id,phone:selected.profile.phone});setSelected(null);}}>Приглашение</Button><Button disabled={!selected.manageable || pending || !selected.profile.active} variant="ghost" onClick={()=>{setResetTarget(selected.profile);setSelected(null);}}>Сбросить пароль</Button></div>
   <SectionCard title="Филиалы"><div className="flex flex-col gap-3">{selected.branchIds.map(id=><div key={id} className="flex items-center justify-between gap-3 text-sm"><span>{branchName(id)}</span><Button size="sm" variant="secondary" disabled={!selected.manageable || pending} onClick={()=>void assign(id,false)}>Убрать доступ</Button></div>)}{!selected.branchIds.length && <p className="text-sm text-muted-foreground">Филиалы не назначены</p>}{selected.manageable && selected.profile.active && <FieldGroup><Field><FieldLabel htmlFor="coach-assignment">Назначить в филиал</FieldLabel><NativeSelect id="coach-assignment" value={assignment} disabled={pending} onChange={e=>setAssignment(e.target.value)}><option value="">Выберите филиал</option>{branches.filter(b=>b.active && !selected.branchIds.includes(b.branchId)).map(b=><option key={b.branchId} value={b.branchId}>{b.name}</option>)}</NativeSelect></Field><Button variant="secondary" disabled={!assignment || pending} onClick={()=>void assign(assignment,true)}>Назначить</Button></FieldGroup>}</div></SectionCard>
   </div>
  </ModalShell>}
  {statusTarget && <ModalShell title={statusTarget.active?"Отключить доступ?":"Включить доступ?"} description={`${statusTarget.firstName} ${statusTarget.lastName}`} closeDisabled={pending} onClose={()=>setStatusTarget(null)} footer={<Button disabled={pending} onClick={()=>void mutate(()=>apiClient.patch(`/dispatcher/coach/${statusTarget.id}/status`,{active:!statusTarget.active}),()=>{setStatusTarget(null);toast.success("Доступ обновлён");})}>{statusTarget.active?"Отключить":"Включить"}</Button>}><p className="text-sm text-muted-foreground">{statusTarget.active?"Тренер потеряет доступ к порталу. Занятия, отчёты и история сохранятся; назначенные занятия нужно переназначить отдельно.":"Тренер снова сможет войти и работать в назначенных филиалах."}</p></ModalShell>}
  {resetTarget && <ModalShell title="Сбросить пароль?" description={`${resetTarget.firstName} ${resetTarget.lastName}`} closeDisabled={pending} onClose={()=>setResetTarget(null)} footer={<Button disabled={pending} onClick={()=>void mutate(async()=>{const data=await apiClient.post<{tempPassword:string}>(`/dispatcher/coach/${resetTarget.id}/reset-password`);setPassword(data.tempPassword);},()=>setResetTarget(null))}>Сбросить</Button>}><p className="text-sm text-muted-foreground">Будет создан временный пароль. Передайте его сотруднику безопасным способом.</p></ModalShell>}
  {password && <ModalShell title="Временный пароль" description="Сохраните пароль и передайте сотруднику. При входе его нужно сменить." onClose={()=>setPassword("")}><code className="break-all text-lg">{password}</code></ModalShell>}
  {invitationTarget && <CoachInvitationDialog {...invitationTarget} role="dispatcher" onClose={()=>setInvitationTarget(null)} />}
  {permissions && <EmployeePermissions id={permissions.id} name={`${permissions.firstName} ${permissions.lastName}`} role="coach" onClose={()=>setPermissions(null)} />}
 </PageShell>;
}
