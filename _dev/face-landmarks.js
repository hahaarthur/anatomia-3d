// Acidentes ósseos novos, nos ossos que o Z-Anatomy não marca (face e ramo da mandíbula). Usado por landmarks-extra.html.
// Posições conferidas olhando a malha de cada osso (mapas de profundidade por raios) e a anatomia (Netter, só como
// referência de nomes e localização). Coordenadas em cm no referencial do app (x: direita < 0, y: altura, z: frente > 0),
// sempre do osso DIREITO; o esquerdo é o espelho (x trocado de sinal).
//   R(origem, direção) = primeira batida de um raio na malha do osso
//   P(ponto)           = vértice do osso mais perto do ponto
// side: 'b' = um de cada lado, 'm' = linha média (um só)
const R = (o, d) => ({ o, d });
const P = (p) => ({ p });
const L = (bone, key, side, rule) => ({ bone, key, side, ...rule });
const X = 20; // longe o bastante para começar fora do osso
// posição (cm) de uma regra num lado ('r', 'l' ou 'm'). ctx.hit(osso, o, d) e ctx.nearest(osso, p) devolvem [x,y,z] em cm.
export function place(f, side, ctx) {
  const m = side === 'l' ? (v) => [-v[0], v[1], v[2]] : (v) => v;
  return f.p ? ctx.nearest(f.bone, m(f.p)) : ctx.hit(f.bone, m(f.o), m(f.d));
}

export default [
  // Maxila
  L('maxila', 'Frontal_process_of_maxilla', 'b', R([-0.9, 158.3, X], [0, 0, -1])),
  L('maxila', 'Zygomatic_process_of_maxilla', 'b', P([-4.5, 155.5, 4.2])),
  L('maxila', 'Alveolar_process_of_maxilla', 'b', R([-2.4, 153.3, X], [0, 0, -1])),
  L('maxila', 'Anterior_nasal_spine', 'm', P([0, 154.3, 7.6])),
  L('maxila', 'Nasal_notch', 'b', R([-1.35, 155.6, X], [0, 0, -1])),
  L('maxila', 'Infra-orbital_foramen', 'b', R([-2.7, 155.5, X], [0, 0, -1])),
  L('maxila', 'Infra-orbital_margin', 'b', R([-2.3, 156.55, X], [0, 0, -1])),
  L('maxila', 'Canine_fossa', 'b', R([-2.6, 154.8, X], [0, 0, -1])),
  L('maxila', 'Orbital_surface_of_maxilla', 'b', R([-2.6, 165, 4.6], [0, -1, 0])),
  L('maxila', 'Maxillary_tuberosity', 'b', R([-2.6, 154.2, -10], [0, 0, 1])),
  L('maxila', 'Palatine_process_of_maxilla', 'b', R([-0.8, 145, 4.8], [0, 1, 0])),
  // Zigomático
  L('osso-zigomatico', 'Frontal_process_of_zygomatic_bone', 'b', R([-X, 158.8, 4.6], [1, 0, 0])),
  L('osso-zigomatico', 'Temporal_process_of_zygomatic_bone', 'b', R([-X, 156.2, 2.6], [1, 0, 0])),
  L('osso-zigomatico', 'Lateral_surface_of_zygomatic_bone', 'b', R([-X, 156.0, 4.4], [1, 0, 0])),
  L('osso-zigomatico', 'Orbital_surface_of_zygomatic_bone', 'b', R([-3.0, 157.3, 4.6], [-1, 0, -0.3])),
  L('osso-zigomatico', 'Temporal_surface_of_zygomatic_bone', 'b', R([-3.4, 156.5, 2.0], [-1, 0, 0.9])),
  // Nasal
  L('osso-nasal', 'Nasal_foramina', 'b', R([-0.4, 158.0, X], [0, 0, -1])),
  L('osso-nasal', 'Ethmoidal_groove_of_nasal_bone', 'b', R([-0.3, 158.0, 0], [0, 0, 1])),
  // Lacrimal
  L('osso-lacrimal', 'Posterior_lacrimal_crest', 'b', R([-X, 157.8, 5.3], [1, 0, 0])),
  L('osso-lacrimal', 'Lacrimal_hamulus', 'b', R([-X, 156.65, 5.4], [1, 0, 0])),
  L('osso-lacrimal', 'Lacrimal_groove', 'b', R([-X, 157.4, 6.0], [1, 0, 0])),
  // Palatino
  L('osso-palatino', 'Horizontal_plate_of_palatine_bone', 'b', R([-1.2, 145, 3.6], [0, 1, 0])),
  L('osso-palatino', 'Perpendicular_plate_of_palatine_bone', 'b', R([0, 155.5, 3.3], [-1, 0, 0])),
  L('osso-palatino', 'Pyramidal_process_of_palatine_bone', 'b', R([-2.2, 145, 2.8], [0, 1, 0])),
  L('osso-palatino', 'Orbital_process_of_palatine_bone', 'b', R([0, 157.1, 2.7], [-1, 0, 0])),
  L('osso-palatino', 'Sphenoidal_process_of_palatine_bone', 'b', R([0, 156.6, 1.8], [-1, 0, 0])),
  L('osso-palatino', 'Posterior_nasal_spine', 'm', P([0, 154.1, 2.66])),
  // Concha nasal inferior
  L('concha-nasal-inferior', 'Lacrimal_process_of_inferior_nasal_concha', 'b', R([-0.85, 165, 5.5], [0, -1, 0])),
  L('concha-nasal-inferior', 'Ethmoidal_process_of_inferior_nasal_concha', 'b', R([-0.85, 165, 4.6], [0, -1, 0])),
  L('concha-nasal-inferior', 'Maxillary_process_of_inferior_nasal_concha', 'b', R([-X, 155.6, 4.6], [1, 0, 0])),
  L('concha-nasal-inferior', 'Medial_surface_of_inferior_nasal_concha', 'b', R([0, 155.2, 4.3], [-1, 0, 0])),
  // Vômer
  L('vomer', 'Ala_of_vomer', 'b', R([-X, 156.6, 2.3], [1, 0, 0])),
  L('vomer', 'Choanal_crest_of_vomer', 'm', R([-0.05, 155.9, -10], [0, 0, 1])),
  // Etmoide
  L('osso-etmoide', 'Crista_galli', 'm', P([0, 159.6, 5.0])),
  L('osso-etmoide', 'Cribriform_plate', 'b', R([-0.3, 165, 3.8], [0, -1, 0])),
  L('osso-etmoide', 'Perpendicular_plate_of_ethmoid', 'm', R([-X, 156.3, 4.6], [1, 0, 0])),
  L('osso-etmoide', 'Orbital_plate_of_ethmoid', 'b', R([-X, 157.4, 3.6], [1, 0, 0])),
  // Mandíbula: ramo e processos (o corpo já tem as marcações do Z-Anatomy)
  L('mandibula', 'Ramus_of_mandible', 'b', R([-X, 153.4, 1.3], [1, 0, 0])),
  L('mandibula', 'Angle_of_mandible', 'b', R([-4.0, 149.5, -1.0], [0, 1, 1])),
  L('mandibula', 'Coronoid_process_of_mandible', 'b', P([-4.29, 155.81, 3.3])),
  L('mandibula', 'Head_of_mandible', 'b', R([-4.4, 165, -0.4], [0, -1, 0])),
  L('mandibula', 'Neck_of_mandible', 'b', R([-4.6, 155.3, -10], [0, 0, 1])),
  L('mandibula', 'Mandibular_notch', 'b', R([-4.4, 165, 2.0], [0, -1, 0])),
  L('mandibula', 'Mandibular_foramen', 'b', R([-2, 153.2, 1.1], [-1, 0, 0])),
  L('mandibula', 'Lingula_of_mandible', 'b', R([-2, 153.6, 1.5], [-1, 0, 0])),
  L('mandibula', 'Pterygoid_fovea', 'b', R([-4.4, 155.5, 1.5], [0, 0, -1])),
  L('mandibula', 'Masseteric_tuberosity', 'b', R([-X, 152.2, 0.8], [1, 0, 0])),
  L('mandibula', 'Pterygoid_tuberosity', 'b', R([-2, 152.2, 0.5], [-1, 0, 0])),
  L('mandibula', 'Alveolar_part_of_mandible', 'b', R([-X, 151.2, 4.8], [1, 0, 0])),
  // Patela (o Z-Anatomy não marca nenhum acidente nela)
  L('patela', 'Base_of_patella', 'b', R([-8.45, 60, -0.4], [0, -1, 0])),
  L('patela', 'Apex_of_patella', 'b', P([-8.71, 41.46, -0.67])),
  L('patela', 'Anterior_surface_of_patella', 'b', R([-8.45, 43.6, X], [0, 0, -1])),
  L('patela', 'Articular_surface_of_patella', 'b', R([-8.45, 43.8, -X], [0, 0, 1])),
];
