// The private app owns authentication. The public page never reads accounts or records.
(() => {
  if (!document.documentElement.hasAttribute('data-home')) return;
  const root = document.getElementById('fourj-home');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const tools = window.FourJTools;
  const fmt = new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'});
  const currency = cents => fmt.format(cents/100);
  const percent = fraction => (fraction * 100).toLocaleString('pt-BR',{maximumFractionDigits:1}) + '%';
  function select(index) {
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected',String(index === i));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = index !== i;
    });
    tabs[index].focus({preventScroll:true});
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click',()=>select(i));
    tab.addEventListener('keydown',e=>{
      const next = {ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if (typeof next === 'number') {e.preventDefault();select(next);}
    });
  });
  function summary(form) {
    const kind = form.dataset.calc;
    const result = tools[kind](Object.fromEntries(new FormData(form)));
    if (kind === 'budget') {
      const {income,planned,margin} = result;
      const description = 'Dos '+currency(income)+' de renda, o plano do mês prevê '+currency(planned)+' em gastos e metas.';
      return [margin < 0 ? 'Falta no orçamento' : margin === 0 ? 'Orçamento equilibrado' : 'Sobra prevista',
        currency(Math.abs(margin)), description, income ? planned/income : null,
        income ? percent(planned/income)+' da renda está comprometida.' : 'Nenhuma renda prevista para o mês.'];
    }
    if (kind === 'goal') {
      const {target,saved,months,remaining,finalContribution} = result;
      return ['Prazo estimado', months ? months+(months===1?' mês':' meses') : 'Meta atingida',
        months ? 'Faltam '+currency(remaining)+'. O último depósito será de '+currency(finalContribution)+'.' : 'O valor guardado já cobre o seu objetivo.',
        saved/target, percent(saved/target)+' da meta já foi guardado.'];
    }
    const {difference,total,down,payment,installments,cash} = result;
    return ['Total parcelado',currency(total),
      currency(down)+' de entrada + '+installments+' × '+currency(payment)+'.',
      null, difference ? (difference > 0 ? 'À vista' : 'Parcelado')+' sai '+currency(Math.abs(difference))+' mais barato.' : 'Os dois preços são iguais a '+currency(cash)+'.'];
  }
  function update(form) {
    const out = form.closest('.hp-panel').querySelector('.hp-result');
    const fields = [...form.querySelectorAll('input')];
    fields.forEach(f => f.removeAttribute('aria-invalid'));
    const items = [];
    function add(tag,text) {
      const el = document.createElement(tag);
      el.textContent = text;
      items.push(el);
      return el;
    }
    try {
      const [label,amount,explanation,ratio,detail] = summary(form);
      add('span',label);
      if (amount.length > 14) add('strong',amount).classList.add('hp-long');
      else add('strong',amount);
      add('p',explanation);
      if (ratio !== null) {
        const bar = add('div','');
        bar.className='hp-bar';
        bar.setAttribute('aria-hidden','true');
        const part = document.createElement('i');
        part.style.width = Math.min(100,ratio*100)+'%';
        bar.append(part);
      } else add('br','');
      add('small',detail);
    } catch(err) {
      const clear = fields.every(f=>!f.value.trim());
      const edited=fields.find(f=>f===document.activeElement);
      if(!clear && edited && edited.value.trim()) {
        try {
          if (edited.name !== 'installments') tools.money(edited.value,'o valor');
        } catch {edited.setAttribute('aria-invalid','true');}
      }
      add('span',clear?'Comece pelos valores':'Confira a simulação');
      add('p',clear ? 'Preencha os campos para ver o resultado. Se o valor for zero, digite 0.' : err.message);
    }
    form.querySelector('.hp-options span').textContent = fields.every(f=>f.value===f.defaultValue) ? 'Exemplo fictício' : 'Sua simulação';
    out.replaceChildren(...items);
  }
  for(const form of root.querySelectorAll('.hp-form')) {
    form.addEventListener('input',()=>update(form));
    form.addEventListener('submit',e=>{ e.preventDefault();e.stopPropagation();update(form); });
    form.querySelector('[data-clear]').addEventListener('click',()=>{
      form.querySelectorAll('input').forEach(input=>input.value='');
      update(form);form.querySelector('input').focus();
    });
    form.querySelector('[data-reset]').addEventListener('click',()=>{form.reset();update(form);});
    update(form);
  }
})();
