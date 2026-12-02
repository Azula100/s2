export const R_RESISTOR = 10;   // Ω
export const R_LAMP = 20;       // Ω
export const MIN_VOLTAGE = 0;   // V
export const MAX_VOLTAGE = 12;  // V
export const VOLTAGE_STEP = 1;  // V
export const MAX_LAMP_POWER = (MAX_VOLTAGE / (R_RESISTOR + R_LAMP)) ** 2 * R_LAMP; // 3.2 W

// Лабораторийн одоогийн төлөв
export const state = {
  voltage: 6,
  switchOn: false,
  current: 0,
  power: 0, // чийдэн дээрх чадал
};

export function calculateCircuit(voltage, switchOn) {
  if (!switchOn) return { current: 0, power: 0 };

  const totalResistance = R_RESISTOR + R_LAMP; // цуваа холболт
  const current = voltage / totalResistance;   // I = U / R
  const power = current * current * R_LAMP;    // P = I² · R_lamp

  return { current, power };
}

export function recalculate() {
  const { current, power } = calculateCircuit(state.voltage, state.switchOn);
  state.current = current;
  state.power = power;
}
