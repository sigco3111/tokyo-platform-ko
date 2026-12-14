import { waterSSR } from './waterline'
import { isMobile } from './device'

const messages={
  ja:{
    controls:{reflectionTitle:'水面反射',planar:'平面反射'},
    touch:{crouch:'かがむ',mute:'消音',restart:'最初から',perf:'負荷表示'},
    canvas:'高円寺駅のホーム。クリックして開始。マウスで見回す。WASD で移動、Shift で早歩き、C でかがむ、T で時代を切り替え、R で最初から、M で消音、P で負荷表示、H で操作表示、Esc でマウスを解放。2126年は F で水面反射を切り替え。',
    nowTitle:'高円寺　17時24分 ｜ Kōenji, Tokyo',futureTitle:'高円寺　2126年の夏 ｜ Kōenji, Tokyo',
    now:'現代',future:'100年後',station:'高円寺',forward:'100年後へ',back:'現代に戻る',
    webgpu:'WebGPU を起動できません。WebGPU 対応ブラウザとハードウェア アクセラレーションを有効にしてください。',
    hdr:'HDR 描画に対応した GPU が必要です。',
    lost:'描画の準備中に GPU との接続が切れました。ページを再読み込みしてください。',
    compression:'圧縮テクスチャの表示には次の機能が必要です。',
    load:'駅のデータを読み込めませんでした。ページを再読み込みしてください。'
  },
  ko:{
    controls:{reflectionTitle:'수면 반사',planar:'평면 반사'},
    touch:{crouch:'웅크리기',mute:'음소거',restart:'처음부터',perf:'부하 표시'},
    canvas:'고엔지역 승강장. 클릭해서 시작합니다. 마우스로 둘러봅니다. WASD로 이동, Shift로 빠르게 걷기, C로 웅크리기, T로 시대 전환, R로 처음부터, M으로 음소거, P로 부하 표시, H로 조작법 표시, Esc로 마우스를 놓습니다. 2126년에서는 F로 수면 반사를 전환합니다.',
    nowTitle:'고엔지 17시 24분 | 도쿄',futureTitle:'고엔지 2126년의 여름 | 도쿄',
    now:'현대',future:'100년 후',station:'고엔지',forward:'2126년으로',back:'현대로 돌아가기',
    webgpu:'WebGPU를 시작할 수 없습니다. WebGPU를 지원하는 브라우저에서 하드웨어 가속을 켜 주세요.',
    hdr:'이 장면에는 HDR 렌더링을 지원하는 GPU가 필요합니다.',
    lost:'시작하는 동안 GPU와의 연결이 끊어졌습니다. 페이지를 새로고침해 주세요.',
    compression:'압축 텍스처를 표시하려면 GPU가 이 기능을 지원해야 합니다.',
    load:'역 데이터를 불러오지 못했습니다. 페이지를 새로고침해 주세요.'
  }
}

export class StartupError extends Error {
  constructor(readonly reason:'webgpu'|'hdr'|'compression'|'lost',readonly detail='',cause?:unknown){
    super(reason+' '+detail,{cause})
  }
}

export function stationUI(startInFuture:boolean){
  if(isMobile)document.body.classList.add('mobile')
  const reflections=document.getElementById('reflections')!
  const ssr=document.getElementById('ssr')!
  const planar=document.getElementById('planar')!
  const year=document.getElementById('year')!
  const era=document.getElementById('era')!
  const next=document.getElementById('destination')!
  const mobileCross=document.getElementById('mobileCross')!
  const touchUI=document.getElementById('touchUI')!
  const btnCrouch=document.getElementById('btnCrouch')!
  const btnMute=document.getElementById('btnMute')!
  const btnRestart=document.getElementById('btnRestart')!
  const btnPerf=document.getElementById('btnPerf')!
  const cross=document.querySelector<HTMLButtonElement>('#cross')!
  const returnHint=document.getElementById('returnHint')!
  const loading=document.getElementById('loading')!
  const line=loading.querySelector<HTMLElement>('.line')!
  let text=messages.ko
  let age=startInFuture?1:0, future=startInFuture, finish=0
  let crossed=startInFuture
  let failure:StartupError | 'load' | undefined
  let peekTimer=0
  let onPerfToggle:(()=>boolean)|undefined
  const travelKey='koenji.travelUsed'
  let travelUsed=false
  try { travelUsed=localStorage.getItem(travelKey)==='1' } catch { /* Storage may be blocked. */ }

  function setSSR(enabled:boolean){
    waterSSR.value=enabled
    ssr.setAttribute('aria-pressed',String(enabled))
    planar.setAttribute('aria-pressed',String(!enabled))
  }
  ssr.onclick=()=>setSSR(true)
  planar.onclick=()=>setSSR(false)
  setSSR(waterSSR.value)

  function updateTime(){
    reflections.hidden=age===0
    if(age===1)crossed=true
    mobileCross.hidden=!crossed
    year.textContent=String(2026+Math.round(age*100))
    era.textContent=age===1?text.future:age===0?text.now:text.station
    const dest=future?text.back:text.forward
    next.textContent=dest
    mobileCross.textContent=dest
    const title=age>=.5?text.futureTitle:text.nowTitle
    if(document.title!==title)document.title=title
  }

  function localize(){
    text=document.documentElement.lang==='ja'?messages.ja:messages.ko
    for(const [id,label] of Object.entries(text.controls))document.getElementById(id)!.textContent=label
    btnCrouch.setAttribute('aria-label',text.touch.crouch)
    btnMute.setAttribute('aria-label',text.touch.mute)
    btnRestart.setAttribute('aria-label',text.touch.restart)
    btnPerf.setAttribute('aria-label',text.touch.perf)
    document.querySelector('canvas')!.setAttribute('aria-label',text.canvas)
    updateTime()
    if(failure){
      document.getElementById('status')!.textContent=failure==='load'?text.load:
        [text[failure.reason],failure.detail].filter(Boolean).join(' ')
    }
  }
  localize()
  window.addEventListener('languagechange',localize)

  return {
    ready(){
      cross.disabled=false
      touchUI.setAttribute('aria-hidden',String(!isMobile))
      document.body.classList.add('ready')
    },
    resetCrossing(){
      crossed=false
      mobileCross.hidden=true
    },
    acknowledgeTravel(){
      if(travelUsed)return
      travelUsed=true
      returnHint.classList.remove('show')
      try { localStorage.setItem(travelKey,'1') } catch { /* Remember for this page only. */ }
    },
    bindPerf(handler:()=>boolean){
      onPerfToggle=handler
      btnPerf.onclick=()=>{
        const on=handler()
        btnPerf.setAttribute('aria-pressed',String(on))
      }
    },
    syncPerf(on:boolean){
      btnPerf.setAttribute('aria-pressed',String(on))
    },
    togglePerf(){
      const on=onPerfToggle?.()
      if(typeof on==='boolean')btnPerf.setAttribute('aria-pressed',String(on))
    },
    toggleReflections(){
      if(reflections.hidden)return
      setSSR(!waterSSR.value)
      if(!document.body.classList.contains('help')){
        reflections.classList.add('peek')
        clearTimeout(peekTimer)
        peekTimer=window.setTimeout(()=>reflections.classList.remove('peek'),1600)
      }
    },
    progress(percent:number){
      line.style.setProperty('--progress',String(percent/100))
      line.setAttribute('aria-valuenow',String(Math.round(percent)))
    },
    display(t:number,value:number,target:boolean){
      if(age!==value||future!==target){
        // Only a completed crossing can prompt. Loading directly in 2126 doesn't count.
        returnHint.classList.toggle('show',value===1 && target && !travelUsed)
        finish=t+2.15
        age=value
        future=target
        updateTime()
      }
      document.body.classList.toggle('travel',t<finish)
    },
    fail(error:unknown){
      if(failure instanceof StartupError&&failure.reason==='lost')return
      failure=error instanceof StartupError?error:'load'
      loading.classList.add('failed')
      localize()
    }
  }
}
