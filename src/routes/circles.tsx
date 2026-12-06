import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { BookOpen, Copy, Loader2, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { sendToReader } from '@/lib/handoff';
import { addCircleNote, circleDetails, createCircle, deleteCircle, deleteCircleNote, joinCircle, listCircles } from '@/lib/circles.functions';
export const Route=createFileRoute('/circles')({head:()=>({meta:[{title:'სამკითხველო კლუბები — LinguaVision'},{name:'description',content:'Read together, share notes and compare reading progress in private LinguaVision circles.'},{property:'og:title',content:'Reading circles — LinguaVision'},{property:'og:description',content:'Read together and share notes in private reading circles.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:Circles});
function Circles(){
  const t=useT();const {user,ready}=useAuth();const nav=useNavigate();const qc=useQueryClient();
  const list=useServerFn(listCircles),create=useServerFn(createCircle),join=useServerFn(joinCircle),details=useServerFn(circleDetails),note=useServerFn(addCircleNote),remove=useServerFn(deleteCircle),removeNote=useServerFn(deleteCircleNote);
  const [id,setId]=useState('');const [title,setTitle]=useState('');const [text,setText]=useState('');const [name,setName]=useState('');const [code,setCode]=useState('');const [body,setBody]=useState('');const [quote,setQuote]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const circles=useQuery({queryKey:['circles',user?.id],queryFn:()=>list(),enabled:!!user});
  const selected=circles.data?.find(c=>c.id===id);
  const info=useQuery({queryKey:['circle',id,user?.id],queryFn:()=>details({data:{id}}),enabled:!!user&&!!selected});
  const refresh=async()=>{await qc.invalidateQueries({queryKey:['circles']});await qc.invalidateQueries({queryKey:['circle']});};
  const action=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');try{await fn();await refresh();}catch(e){setError(e instanceof Error?e.message:t('შენახვა ვერ მოხერხდა'));}finally{setBusy(false);}};
  return <main className="mx-auto max-w-5xl px-4 py-8"><h1 className="font-display text-3xl font-bold">{t('სამკითხველო კლუბები')}</h1>
  {!ready?<Loader2 className="mt-6 animate-spin"/>:!user?<Button className="mt-6" asChild><Link to="/auth">{t('შესვლა')}</Link></Button>:<>
  <div className="mt-6 flex flex-wrap gap-2">{circles.data?.map(c=><Button key={c.id} variant={id===c.id?'default':'outline'} className="h-auto max-w-full whitespace-normal" onClick={()=>setId(c.id)}><Users/>{c.title}</Button>)}<Button size="icon" variant="ghost" aria-label={t('განახლება')} onClick={()=>void refresh()}><RefreshCw/></Button></div>
  {(circles.isError||info.isError)&&<p role="alert" className="mt-3 text-destructive">{t('კლუბის ჩატვირთვა ვერ მოხერხდა')}</p>}
  {selected?<section className="mt-8 space-y-5"><div className="flex flex-wrap items-center gap-2"><h2 className="min-w-0 flex-1 break-words font-display text-2xl">{selected.title}</h2><Button onClick={()=>{sendToReader(selected.text);sessionStorage.setItem('lv.reading-circle',JSON.stringify({id:selected.id,text:selected.text}));void nav({to:'/read'});}}><BookOpen/>{t('კითხვა')}</Button><Button size="icon" variant="outline" title={t('მოწვევის კოპირება')} aria-label={t('მოწვევის კოპირება')} onClick={()=>void navigator.clipboard.writeText(selected.invite_code).then(()=>toast.success(t('დაკოპირებულია'))).catch(()=>setError(t('კოპირება ვერ მოხერხდა')))}><Copy/></Button>{selected.owner_id===user.id&&<Button size="icon" variant="ghost" aria-label={t('კლუბის წაშლა')} disabled={busy} onClick={()=>{if(confirm(t('წაიშალოს კლუბი და ყველა ჩანიშვნა?')))void action(async()=>{await remove({data:{id}});setId('');});}}><Trash2/></Button>}</div>
  <p className="break-all text-xs text-muted-foreground">{t('მოწვევის კოდი')}: {selected.invite_code}</p>
  <div className="grid gap-4 sm:grid-cols-2">{info.data?.members.map(m=><div key={m.user_id} className="space-y-2"><p className="flex justify-between gap-2"><span className="break-words">{m.name}</span><span>{m.progress}%</span></p><Progress value={m.progress}/></div>)}</div>
  <details><summary className="cursor-pointer text-primary">{t('საერთო ტექსტი')}</summary><p dir="auto" className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap font-read text-xl">{selected.text}</p></details>
  <form className="space-y-3 border-t pt-5" onSubmit={e=>{e.preventDefault();void action(async()=>{await note({data:{id,body,quote}});setBody('');setQuote('');});}}><h3 className="font-display text-xl">{t('გაზიარებული ჩანიშვნები')}</h3><Input aria-label={t('ციტატა')} placeholder={t('ციტატა')} value={quote} maxLength={1000} onChange={e=>setQuote(e.target.value)}/><Textarea aria-label={t('ჩანიშვნა')} placeholder={t('ჩანიშვნა')} value={body} maxLength={4000} onChange={e=>setBody(e.target.value)} required/><Button disabled={busy||!body.trim()}><Plus/>{t('ჩანიშვნის დამატება')}</Button></form>
  {info.data?.notes.map(n=><article key={n.id} className="border-b pb-4"><div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{info.data.members.find(m=>m.user_id===n.user_id)?.name??t('წევრი')}</p>{n.user_id===user.id&&<Button size="icon" variant="ghost" aria-label={t('ჩანიშვნის წაშლა')} onClick={()=>void action(()=>removeNote({data:{id:n.id}}))}><Trash2/></Button>}</div>{n.quote&&<blockquote dir="auto" className="my-2 border-s-2 border-primary ps-3 text-muted-foreground">{n.quote}</blockquote>}<p dir="auto" className="whitespace-pre-wrap break-words">{n.body}</p></article>)}
  </section>:<p className="mt-4 text-muted-foreground">{t('აირჩიე კლუბი ან შექმენი ახალი.')}</p>}
  <div className="mt-10 grid gap-8 border-t pt-6 md:grid-cols-2"><form className="space-y-3" onSubmit={e=>{e.preventDefault();void action(async()=>{const cid=await create({data:{title,text,name}});setId(cid);setTitle('');setText('');});}}><h2 className="font-display text-xl">{t('ახალი კლუბი')}</h2><Input aria-label={t('შენი სახელი')} placeholder={t('შენი სახელი')} value={name} maxLength={80} onChange={e=>setName(e.target.value)} required/><Input aria-label={t('კლუბის სახელი')} placeholder={t('კლუბის სახელი')} value={title} maxLength={120} onChange={e=>setTitle(e.target.value)} required/><Textarea aria-label={t('კლუბის ტექსტი')} placeholder={t('საერთო ტექსტი')} value={text} maxLength={100000} onChange={e=>setText(e.target.value)} required/><Button disabled={busy}><Plus/>{t('კლუბის შექმნა')}</Button></form>
  <form className="space-y-3" onSubmit={e=>{e.preventDefault();void action(async()=>setId(await join({data:{code,name}})));}}><h2 className="font-display text-xl">{t('კლუბში გაწევრიანება')}</h2><Input aria-label={t('წევრის სახელი')} placeholder={t('შენი სახელი')} value={name} maxLength={80} onChange={e=>setName(e.target.value)} required/><Input aria-label={t('მოწვევის კოდი')} placeholder={t('მოწვევის კოდი')} value={code} onChange={e=>setCode(e.target.value)} required/><Button disabled={busy}><Users/>{t('გაწევრიანება')}</Button></form></div>
  {busy&&<Loader2 className="mt-4 animate-spin"/>}{error&&<p role="alert" className="mt-4 text-destructive">{error}</p>}
  </>}
  </main>;
}
