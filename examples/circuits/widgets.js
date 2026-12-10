widget('ohm', {
  title: 'Be the battery', hint: 'Push harder with the voltage, or pinch harder with the resistance. Watch the bulb.', alt: 'A bulb whose brightness depends on voltage and resistance', w: 560, h: 190,
  sliders: [{ label: 'Voltage (push)', min: 0, max: 12, step: .5, val: 6 }, { label: 'Resistance (pinch)', min: 1, max: 24, step: 1, val: 12 }],
  draw(V, R) {
    const I = V / R, P = V * I, b = Math.min(1, P / 24), th = 26 - R * .8; let o = '';
    o += `<rect x="30" y="${95 - th / 2}" width="400" height="${r1(th)}" rx="${r1(th / 2)}" class="fill1"/>`;
    const n = Math.round(Math.min(26, I * 8)); for (let k = 0; k < n; k++) o += `<circle cx="${r1(44 + 372 * (k + .5) / Math.max(1, n))}" cy="95" r="4" class="f2"/>`;
    o += `<circle cx="486" cy="95" r="${r1(34 + 26 * b)}" class="lit" opacity="${(.06 + .34 * b).toFixed(2)}"/><circle cx="486" cy="95" r="30" class="lit" opacity="${(.12 + .88 * b).toFixed(2)}"/><circle cx="486" cy="95" r="30" class="cgk"/>`;
    return [o, `Current = ${V} ÷ ${R} = <strong>${n2(I)} A</strong>. Power = ${V} × ${n2(I)} = <strong>${n2(P)} W</strong>. ${V === 0 ? 'No push, no flow.' : I > 3 ? 'Something smells warm.' : I < .4 ? 'Barely a trickle.' : 'Double the push and the current doubles.'}`];
  }
});
