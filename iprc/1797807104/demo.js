(() => {
  const form=document.getElementById('rc-test'),note=document.getElementById('rc-result');
  const button=form.querySelector('button');
  form.onsubmit=async event=>{
    event.preventDefault();
    button.disabled=true;
    note.textContent='正在验证…';
    try {
      const level=Number(new FormData(form).get('level'));
      const result=await window.RcRisk.run('default',{
        form,prepare:async(_,signal)=>{
          const challenge=await window.RcCaptcha.demo(level,signal);
          return {context:challenge.flow,engine:'v3',challenge,score:Math.min(2,level)};
        },
        submit:async proof=>{
          if(proof.type!=='rc'||proof.proof)throw Error('测试凭据无效。');
          return {demo:true};
        }
      });
      if(result.demo)note.textContent='验证通过，可以继续测试其他题型。';
    }catch(e){note.textContent=e.code==='risk_cancelled'?'已取消验证。':e.message;}
    finally{button.disabled=false;button.focus();}
  };
})();
