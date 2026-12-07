// The skill stack shown as a node graph on /about.
// Four pillars → subsections → tools (or methods, for Product & Systems).
// Each tool is listed once, under the place it is used most; `RELATIONS`
// adds the few cross-links that make the graph more than a tree.

export type SkillSub = {
  code: string;
  title: string;
  tools?: string[];
  methods?: string[];
};

export type SkillPillar = {
  code: string;
  title: string;
  subs: SkillSub[];
};

export const SKILL_PILLARS: SkillPillar[] = [
  {
    code: '01',
    title: 'Visual & Motion',
    subs: [
      { code: '01.1', title: 'Identity, Type & Print', tools: ['Illustrator', 'InDesign', 'Photoshop', 'Procreate'] },
      { code: '01.2', title: 'Motion & Animation', tools: ['After Effects', 'Cinema 4D', 'Rive', 'Krita'] },
      { code: '01.3', title: 'Video, Edit & Sound', tools: ['Premiere Pro', 'DaVinci Resolve', 'Audition'] },
      { code: '01.4', title: '3D & Rendering', tools: ['Blender', 'Substance Painter'] },
    ],
  },
  {
    code: '02',
    title: 'Product & Systems',
    subs: [
      {
        code: '02.1',
        title: 'Research & Discovery',
        methods: ['Field research & interviews', 'Problem framing', 'Synthesis & mental models', 'Journey & service mapping', 'Usability testing'],
      },
      {
        code: '02.2',
        title: 'Interaction & UI',
        tools: ['Figma'],
        methods: ['IA & user flows', 'Wireframes & prototypes', 'Voice & multimodal', 'Micro-interactions', 'Accessibility & edge states'],
      },
      {
        code: '02.3',
        title: 'Design Systems & Data Viz',
        methods: ['Components & tokens', 'Data visualization', 'Information design'],
      },
      {
        code: '02.4',
        title: 'Learning Experience Design',
        methods: ['Curriculum design', 'Branching scenarios', 'Courseware & simulations', 'SCORM deployment'],
      },
    ],
  },
  {
    code: '03',
    title: 'Hardware, Objects & Environments',
    subs: [
      { code: '03.1', title: 'Physical Computing', tools: ['ESP32', 'Arduino', 'Raspberry Pi', 'Sensors & actuators'] },
      { code: '03.2', title: 'Prototyping & Fabrication', tools: ['AutoCAD', '3D printing', 'Laser cutting', 'Enclosures & mechanisms'] },
      { code: '03.3', title: 'Projection & Spatial Media', tools: ['TouchDesigner', 'MadMapper', 'Resolume Arena', 'OBS Studio'] },
    ],
  },
  {
    code: '04',
    title: 'AI & Creative Code',
    subs: [
      { code: '04.1', title: 'Generative AI Workflows', tools: ['ComfyUI', 'Gemini API', 'ElevenLabs API', 'Ollama', 'Hugging Face', 'Vizcom'] },
      { code: '04.2', title: 'Computer Vision & Real-Time', tools: ['OpenCV', 'MediaPipe', 'OSC / WebSockets'] },
      { code: '04.3', title: 'Creative Code & Web', tools: ['Python', 'React', 'Next.js', 'Three.js', 'GLSL / WebGL'] },
    ],
  },
];

// Cross-links: [node, node], each a tool/method name or a subsection code.
export const RELATIONS: [string, string][] = [
  ['TouchDesigner', '04.2'],
  ['OSC / WebSockets', '03.1'],
  ['Python', 'OpenCV'],
  ['Blender', '3D printing'],
  ['Vizcom', '03.2'],
  ['Rive', 'Micro-interactions'],
  ['ElevenLabs API', 'Voice & multimodal'],
  ['Figma', '02.3'],
  ['Data visualization', 'Three.js'],
  ['Premiere Pro', 'Courseware & simulations'],
];
