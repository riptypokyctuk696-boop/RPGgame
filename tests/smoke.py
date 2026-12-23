"""Browser regression suite. Run: python tests/smoke.py (Playwright + Chromium)."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((root/'index.html').as_uri())
    page.evaluate('localStorage.clear()')
    page.reload()
    def ev(code):return page.evaluate(code)
    def check(label,code):
        assert ev(code),label
        print('PASS',label)
    # Real UI: offline start.
    page.get_by_role('button',name='新建旅程').click()
    page.locator('#hero-name').fill('旅人')
    page.get_by_role('button',name='下一步').click()
    page.get_by_role('button',name='下一步').click()
    page.get_by_role('button',name='离线开始').click()
    check('offline opening and receipt', 'state.place==="town" && state.archive.length===1 && state.receipts.length===1')
    ev('move("tower")')
    check('reject disconnected map movement', 'state.place==="town"')
    ev('move("forest")')
    check('route and checkpoint', 'state.place==="forest" && state.checkpoints.length===1')
    ev('rollback()')
    check('rollback restores map and receipt','state.place==="town" && state.receipts.length===1 && state.archive.length===1')
    ev('for(let n=0;n<175;n++)append("诺菈",n===0?"我们约定寻找遗落的银铃。":"普通行路记录 "+n);save()')
    check('Chinese memory recall beyond recent UI', 'state.log.length===160 && state.archive.length===176 && recallMemory("寻找银铃的约定").some(r=>r.text.includes("遗落的银铃"))')
    page.reload()
    check('archive persistence on reload','state.archive.length===176 && recallMemory("寻找银铃").length>0')
    ev('screen="game";render();checkpoint("semantic");stageNarrative("action","你接过铜印。诺菈答应与你一起寻找银铃。","接下委托");')
    ev('globalThis.t=state.narrative;globalThis.events=[{type:"scene",id:"seal",quote:"你接过铜印"},{type:"fact",id:"memory",quote:"诺菈答应与你一起寻找银铃"}];commitNarrative(t,events);commitNarrative(t,events)')
    check('semantic receipt idempotency and fact', 'state.storyFlags.seal===true && state.facts.length===1 && state.receipts.filter(r=>r.id===t.id).length===1')
    ev('rollback()')
    check('semantic rollback clears fact and flag','!state.storyFlags.seal && state.facts.length===0 && state.narrative===null')
    ev('move("forest");checkpoint("encounter");queueEncounter("mill");beginBattle();takeTurn("attack")')
    check('combat damage and checkpoint', 'state.battle.enemy.hp<state.battle.enemy.max && state.receipts.some(r=>r.kind==="combat-action")')
    ev('rollback()')
    check('combat action restored', 'state.battle.enemy.hp===state.battle.enemy.max && state.battle.actor===0')
    ev('state.party[0].hp-=10;save();takeTurn("potion")')
    check('potion consumed', 'state.potions===1')
    ev('rollback()')
    check('potion rollback', 'state.potions===2 && state.party[0].hp===state.party[0].max-10')
    ev('state.battle.enemy.hp=1;takeTurn("attack")')
    check('victory experience and report', 'state.xp===12 && state.reports.length===1 && state.clear.includes("mill")')
    ev('rollback()')
    check('victory rollback includes report and clear', 'state.xp===0 && state.reports.length===0 && !state.clear.includes("mill") && state.gallery.length===0')
    ev('close();savesDialog()')
    page.get_by_role('button',name='保存',exact=True).first.click()
    check('slot persisted', 'read(SLOT_KEY+1).data.xp===0')
    ev('globalThis.exported=packSave();globalThis.copy=unpackSave(exported)')
    check('export import round trip', 'JSON.stringify(copy)===JSON.stringify(state)')
    check('invalid import refused','(()=>{try{unpackSave({place:"nonsense"});return false}catch{return true}})()')
    ev('let legacy=clone(state);for(const k of ["schema","archive","receipts","checkpoints","facts","txSequence"])delete legacy[k];globalThis.migrated=normalizeSave(legacy)')
    check('v1 old save migration', 'migrated.schema===2 && migrated.archive.length===legacy.log.length && migrated.party.length===legacy.party.length')
    assert not errors,errors
    print('PASS no browser exceptions')
    browser.close()
