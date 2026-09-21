# Reader compartido para archivos de nómina

El comparador universal ya tiene un lector flexible de CSV/XLSX. El validador MX conserva deliberadamente su validación estricta de plantilla, límite y reglas propias.

Antes de extraer `src/lib/workbook-reader.ts`, validar en un navegador archivos reales no sensibles para confirmar que una capa compartida no cambia: lectura de fórmulas almacenadas, ceros a la izquierda, números de fila y rechazo de plantillas MX no válidas. Hasta entonces, no se reutiliza el lector de forma parcial ni se amplían los límites del validador MX.
