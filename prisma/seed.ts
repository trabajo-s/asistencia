import { prisma } from "@/lib/prisma";

async function main() {
  // =========================
  // SEXOS
  // =========================
  await prisma.sexos.createMany({
    data: [
      { nombre: "Hombre" },
      { nombre: "Mujer" },
    ],
    skipDuplicates: true,
  });

  // =========================
  // GRADOS
  // =========================
  await prisma.grados.createMany({
    data: [
      { nombre: "General de División", abrev: "Gral. Div." },
      { nombre: "General de Brigada", abrev: "Gral. Bgda." },
      { nombre: "General de Ala", abrev: "Gral. Ala" },
      { nombre: "General Brigadier", abrev: "Gral. Brig." },
      { nombre: "General de Grupo", abrev: "Gral. Gpo." },
      { nombre: "Coronel", abrev: "Cor." },
      { nombre: "Teniente Coronel", abrev: "Tte. Cor." },
      { nombre: "Mayor", abrev: "Myr." },
      { nombre: "Capitán Primero", abrev: "Cap. 1/o." },
      { nombre: "Capitán Segundo", abrev: "Cap. 2/o." },
      { nombre: "Teniente", abrev: "Tte." },
      { nombre: "Sargento Primero", abrev: "Sgto. 1/o." },
      { nombre: "Sargento Segundo", abrev: "Sgto. 2/o." },
      { nombre: "Cabo", abrev: "Cabo" },
      { nombre: "Soldado", abrev: "Sld." },
    ],
    skipDuplicates: true,
  });
}

main()
  .then(async () => {
    console.log("✅ Catálogos cargados correctamente");
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Error cargando catálogos", e);
    await prisma.$disconnect();
    process.exit(1);
  });
