import type { CountryCode } from "../lib/country-rules";

// Describe el alcance del instrumento, no una verificación completa del derecho.
export const VACATION_PAGE_COPY: Record<Exclude<CountryCode, "mx">, { title: string; description: string; intro: string }> = {
  es: {
    title: "Vacaciones en España: referencia anual | CuadraNómina",
    description: "Consulta la referencia anual de vacaciones en España: 30 días naturales, convenio y límites. No calcula días proporcionales ni saldo pendiente.",
    intro: "La referencia mínima anual en España es de 30 días naturales. Consulta esta duración con tus fechas y revisa el convenio o contrato, que puede mejorarla. El instrumento no calcula vacaciones proporcionales, días ya disfrutados ni saldo pendiente; una fracción de año no equivale a ausencia de derecho.",
  },
  co: {
    title: "Vacaciones en Colombia: días hábiles | CuadraNómina",
    description: "Consulta la referencia de 15 días hábiles de vacaciones por año de servicio en Colombia. Calculadora por fechas, fuentes y límites explícitos.",
    intro: "La referencia general en Colombia es de 15 días hábiles por cada año de servicio. Introduce la fecha de ingreso y la fecha de consulta para revisar la antigüedad. Este instrumento no suma períodos acumulados ni calcula compensación, fracciones o regímenes especiales.",
  },
  ar: {
    title: "Vacaciones en Argentina por antigüedad | CuadraNómina",
    description: "Consulta vacaciones en Argentina según antigüedad al 31 de diciembre del año elegido: tramos de 14, 21, 28 y 35 días corridos y límites del cálculo.",
    intro: "En Argentina, la escala general distingue 14, 21, 28 y 35 días corridos según la antigüedad al 31 de diciembre del año de vacaciones elegido. No utiliza la fecha de hoy como cierre. La consulta de duración no verifica los requisitos de tiempo trabajado, la proporcionalidad ni convenios especiales.",
  },
  pe: {
    title: "Vacaciones en Perú: duración anual | CuadraNómina",
    description: "Consulta los 30 días calendario como referencia anual de vacaciones en Perú. No verifica jornada, récord vacacional ni régimen para adquirir el derecho.",
    intro: "Los 30 días calendario son una referencia de duración anual del descanso vacacional en el régimen privado de Perú. Cumplir un año no basta para validar todo el derecho: este instrumento no comprueba la jornada, el récord vacacional ni el régimen aplicable. No calcula saldos, fraccionamiento o liquidaciones.",
  },
  cl: {
    title: "Feriado progresivo en Chile: calculadora | CuadraNómina",
    description: "Consulta feriado anual y progresivo en Chile con antigüedad actual y hasta 10 años anteriores reconocidos. Revisa días hábiles, fuentes y excepciones.",
    intro: "Consulta la referencia de feriado anual y progresivo en Chile con los años del empleador actual y, cuando proceda, hasta 10 años anteriores reconocidos. No se presume que la antigüedad actual sea toda la reconocible. Debes comprobar su acreditación; el instrumento no aplica la regla austral de 20 días ni situaciones especiales.",
  },
};
