# v0.43 未包扎恶化与床倍率规则

- applyTimePassage可传options.bedMultiplier，P=种族愈合×床倍率×max/100；仍只把treated转HP。
- 新：未包扎切割伤缺损>20%才恶化。按FCS推演式s=clamp((缺失%(含已处置扣减)−20)/70,0,1)，hp+treated>0时×0.25；D由韧性0的1.7线性降到100的0.03；每秒损血=0.05×1.5×D×s×1.2。损失加到cut并扣value，最低−max；<=20%或已完全包扎不恶化。
- sleepHours(state,hours,bedMultiplier)按小时推进时间并调用同一规则（尚未有UI床位按钮/租用）。
- 尚未实现：流血/血容量、止血、晕眩、夹板、床铺真实交互、骨人维修床。
- 第45套medical-deterioration-bed-test通过；全套45。
