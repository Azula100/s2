export const R_RESISTOR = 10;   // Ω (анхны утга)
export const MIN_RESISTANCE = 5;   // Ω
export const MAX_RESISTANCE = 50;  // Ω
export const RESISTANCE_STEP = 5;  // Ω
export const R_LAMP = 20;       // Ω
export const MIN_VOLTAGE = 0;   // V
export const MAX_VOLTAGE = 12;  // V
export const VOLTAGE_STEP = 1;  // V
// Чийдэнгийн хамгийн их чадал (12 V, хамгийн бага эсэргүүцэл)
export const MAX_LAMP_POWER = (MAX_VOLTAGE / (MIN_RESISTANCE + R_LAMP)) ** 2 * R_LAMP;

export const state = {
  voltage: 6,
  resistance: R_RESISTOR,
  switchOn: false,
  current: 0,
  power: 0, // чийдэн дээрх чадал
};
export function calculateCircuit(voltage, switchOn, resistance = R_RESISTOR) {
  if (!switchOn) return { current: 0, power: 0 };

  const totalResistance = resistance + R_LAMP; // цуваа холболт
  const current = voltage / totalResistance;   // I = U / R
  const power = current * current * R_LAMP;    // P = I² · R_lamp

  return { current, power };
}
export function recalculate() {
  const { current, power } = calculateCircuit(state.voltage, state.switchOn, state.resistance);
  state.current = current;
  state.power = power;
}