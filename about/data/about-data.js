window.ABOUT_DATA = {
  profile: {
    role: "Incoming PhD Student in Computer Science",
    affiliation: "Shanghai Jiao Tong University × Beijing Zhongguancun Academy",
    phdPeriod: "2027–",
    undergraduate: "Computer Science and Technology, Shanghai University",
    undergraduatePeriod: "2023-2027",
    advisors: "",
    // Optional strings may be empty; optional lists may be [].
    homeKeywords: [
      { school: "SJTU × Beijing Zhongguancun Academy", label: "Incoming PhD · 2027–" },
      { school: "Shanghai University", label: "Undergraduate · 2023–2027" }
    ],
    bio: "I am an undergraduate in Computer Science and Technology at Shanghai University (2023–2027) and will begin my PhD in 2027.",
    research: "I study how to learn from structured and temporal data, with a focus on forecasting, clustering, and generation under heterogeneity and uncertainty."
  },
  personalInfo: {
    name: "Wei Li",
    alternateName: "William",
    cv: "",
    email: "liwei008009@163.com",
    github: "https://github.com/William-Liwei",
    googleScholar: "https://scholar.google.com/citations?user=jLPVuhoAAAAJ",
    orcid: "https://orcid.org/0009-0008-8108-4854"
  },
  news: [
    { year: 2026, month: 12, content: "<strong>ProtoFlowTS</strong> accepted to the <strong>AAAI 2027 Main Technical Track (CCF-A)</strong> for poster presentation. <a href=\"https://arxiv.org/abs/2612.07725\" target=\"_blank\" rel=\"noopener\">arXiv →</a> · <a href=\"/2026/12/02/Three-CCF-A-Time-Series-Papers/\">Read the overview →</a>" },
    { year: 2026, month: 12, content: "Presented <strong>SDFlow</strong> as a poster at <strong>NeurIPS 2026</strong> in Sydney. <a href=\"/2026/12/13/NeurIPS2026-Sydney/\">Read the trip notes →</a>" },
    { year: 2026, month: 11, content: "Our preprint <strong>UniFlow</strong> is now available on <a href=\"https://arxiv.org/abs/2611.04825\" target=\"_blank\" rel=\"noopener\">arXiv</a>." },
    { year: 2026, month: 11, content: "Awarded the <strong>Baosteel Scholarship</strong>." },
    { year: 2026, month: 10, content: "Awarded the <strong>National Scholarship</strong>." },
    { year: 2026, month: 9, content: "SDFlow accepted for <strong>Poster Presentation</strong> at <strong>NeurIPS 2026 (CCF-A)</strong>. <a href=\"/2026/11/07/SDFlow-UniFlow/\">Read the paper story →</a>" },
    { year: 2026, month: 8, content: "APCL accepted to <strong>KDD 2026 (CCF-A)</strong> and presented as a poster. <a href=\"/2026/05/31/KDD2026-APCL/\">Read the paper story →</a>" },
    { year: 2026, month: 5, content: "Won <strong>International First Prize</strong> at <strong>ASC26</strong>." },
    { year: 2026, month: 2, content: "One full paper (ClusterPatchTST) accepted for <strong>Oral Presentation</strong> at <strong>DASFAA 2026 (CCF-B)</strong>." },
    { year: 2026, month: 2, content: "Advanced to the finals of the <strong>ASC Student Supercomputer Challenge</strong>." },
    { year: 2026, month: 1, content: "Two papers (ScatterFusion, AWGformer) accepted for <strong>Poster Presentation</strong> at <strong>ICASSP 2026 (CCF-B)</strong>." },
    { year: 2026, month: 1, content: "Awarded the <strong>Xiaomi Scholarship</strong>." },
    { year: 2025, month: 9, content: "Awarded the <strong>Shanghai Scholarship</strong> after a year that included ranking <strong>#1 in GPA</strong>, publishing four first-author papers at <strong>CCF-C</strong> ranked conferences, and winning multiple national programming contest awards." },
    { year: 2025, month: 8, content: "Awarded First Prize in the <strong>Baidu Star Programming Contest - Talent Track</strong> and <strong>MaTiBei Collegiate Programming Contest</strong>." },
    { year: 2025, month: 6, content: "Two papers (SWIFT, TimeFlowDiffuser) accepted for <strong>Oral Presentation</strong> at <strong>ICANN 2025 (CCF-C)</strong>." },
    { year: 2025, month: 5, content: "Two papers (LWSpace, EnergyPatchTST) accepted for <strong>Oral Presentation</strong> at <strong>ICIC 2025 (CCF-C)</strong>." },
    { year: 2025, month: 5, content: "The self-developed <strong>CCF Online</strong> academic conference portal is now live." },
    { year: 2024, month: 11, content: "Awarded Second Prize in the 'E-Cloud Cup' Shanghai Collegiate Cloud Computing Application Contest." },
    { year: 2024, month: 7, content: "Awarded Gold Medal in the university-level China 'Internet+' Innovation Competition." }
  ],
  // Stable id keeps shared publication links valid when titles or figures change.
  // Every selected: true entry appears on About, ordered by display_order.
  publications: [
    {
      title: "ProtoFlowTS: Retrieval-Grounded Residual Flow for Text-Conditioned Time-Series Generation",
      display_order: 0,
      authors: "<strong>Li, W.*</strong>, Xiao, J.*, Li, X., Sheng, L., Li, M., Dai, H., & Chen, G.",
      venue: "AAAI Conference on Artificial Intelligence (AAAI 2027)",
      year: 2027,
      month: 12,
      badges: [{ type: "ccf", text: "CCF-A" }, { type: "paper", text: "Main Track" }, { type: "poster", text: "Poster" }, { type: "author", text: "First Author" }],
      links: [
        { type: "arxiv", url: "https://arxiv.org/abs/2612.07725" },
        { type: "blog", url: "/2026/12/02/Three-CCF-A-Time-Series-Papers/" }
      ],
      id: "protoflowts",
      selected: true,
      thumbnail: "protoflowts.png",
      summary: "Grounds text-conditioned time-series generation in a frozen semantic prototype bank and refines query-specific temporal details through residual latent flow matching.",
      abstract: "ProtoFlowTS introduces a three-stage route-retrieve-refine framework for text-conditioned time-series generation. It learns a VQ-VAE latent space from time series, builds a frozen training-only prototype repository, routes each text query to semantic prototype families to retrieve a latent start state, and refines query-specific details with residual latent flow matching.",
      bibtex: `@inproceedings{li2027protoflowts,
  title={ProtoFlowTS: Retrieval-Grounded Residual Flow for Text-Conditioned Time-Series Generation},
  author={Li, Wei and Xiao, Jingge and Li, Xiaofan and Sheng, Li and Li, Meng and Dai, Haipeng and Chen, Guihai},
  booktitle={Proceedings of the AAAI Conference on Artificial Intelligence},
  year={2027},
  eprint={2612.07725},
  archivePrefix={arXiv},
  url={https://arxiv.org/abs/2612.07725}
}`
    },
    {
      title: "UniFlow: Unified Multi-Scale Flow Matching for Time Series Generation",
      display_order: 3,
      authors: "Feng, S.*, <strong>Li, W.*</strong>, Liu, S., Wu, M., Miao, C., & Zhao, P.",
      venue: "arXiv preprint arXiv:2611.04825",
      year: 2026,
      month: 11,
      badges: [{ type: "paper", text: "Preprint" }, { type: "author", text: "Co-first Author" }],
      links: [
        { type: "arxiv", url: "https://arxiv.org/abs/2611.04825" },
        { type: "github", url: "https://github.com/William-Liwei/uniflow" },
        { type: "blog", url: "/2026/11/07/SDFlow-UniFlow/" }
      ],
      id: "uniflow",
      thumbnail: "uniflow.png",
      summary: "Unifies multiscale temporal information into a shared token sequence and generates time series in parallel with geometry-aware categorical flow matching.",
      abstract: "UniFlow combines shared-semantic multiscale tokenization with non-autoregressive time-series generation. Shared-index voting consolidates complementary temporal views into one public-ID sequence, while scale-specific codebooks retain reconstruction details. Geometry-aware categorical flow matching starts from learned low-rank anchors and generates the shared identities in parallel. Experiments across four benchmarks evaluate generative fidelity, cross-scale consistency, and inference efficiency.",
      bibtex: `@misc{feng2026uniflow,
  title={UniFlow: Unified Multi-Scale Flow Matching for Time Series Generation},
  author={Feng, Shibo and Li, Wei and Liu, Songhua and Wu, Min and Miao, Chunyan and Zhao, Peilin},
  year={2026},
  eprint={2611.04825},
  archivePrefix={arXiv},
  primaryClass={stat.ML},
  url={https://arxiv.org/abs/2611.04825}
}`
    },
    {
      title: "Adaptive Prototypical Contrastive Learning for Time Series Clustering",
      display_order: 2,
      authors: "<strong>Li, W.</strong>",
      venue: "ACM SIGKDD International Conference on Knowledge Discovery and Data Mining (KDD 2026)",
      year: 2026,
      month: 8,
      badges: [{ type: "ccf", text: "CCF-A" }, { type: "paper", text: "Full Paper" }, { type: "poster", text: "Poster" }, { type: "author", text: "Sole Author" }],
      links: [
        { type: "link", label: "ACM DL", url: "https://dl.acm.org/doi/10.1145/3770855.3817773" },
        { type: "github", url: "https://github.com/William-Liwei/apcl" },
        { type: "blog", url: "/2026/05/31/KDD2026-APCL/" }
      ],
      id: "apcl",
      selected: true,
      thumbnail: "apcl.png",
      summary: "Learns time-series representations and the number of clusters together, using hierarchical prototypes and an MDL-guided contrastive objective.",
      abstract: "Addresses time-series clustering with an unknown number of clusters by combining hierarchical prototypes, contrastive learning, and the MDL principle to jointly learn representations and cluster cardinality.",
      bibtex: `@inproceedings{li2026apcl,
  title={Adaptive Prototypical Contrastive Learning for Time Series Clustering},
  author={Li, Wei},
  booktitle={ACM SIGKDD International Conference on Knowledge Discovery and Data Mining},
  year={2026},
  doi={10.1145/3770855.3817773},
  url={https://dl.acm.org/doi/10.1145/3770855.3817773}
}`
    },
    {
      title: "SDFlow: Similarity-Driven Flow Matching for Time Series Generation",
      display_order: 1,
      authors: "<strong>Li, W.*</strong>, Feng, S.*, Wu, P., Gao, X., Wu, M., & Zhao, P.",
      venue: "Conference on Neural Information Processing Systems (NeurIPS 2026)",
      year: 2026,
      month: 9,
      badges: [{ type: "ccf", text: "CCF-A" }, { type: "paper", text: "Full Paper" }, { type: "poster", text: "Poster" }, { type: "author", text: "First Author" }],
      links: [
        { type: "arxiv", url: "https://arxiv.org/abs/2605.05736" },
        { type: "github", url: "https://github.com/William-Liwei/SDFlow" },
        { type: "blog", url: "/2026/11/07/SDFlow-UniFlow/" }
      ],
      id: "sdflow",
      selected: true,
      thumbnail: "sdflow.png",
      summary: "Generates time series in parallel by combining a low-rank latent space with similarity-guided flow matching, connecting the generative process to the geometry of temporal data.",
      abstract: "SDFlow introduces a similarity-driven, non-autoregressive flow-matching framework for time-series generation in high-dimensional discrete latent spaces. By learning a low-rank subspace and initializing generation with similarity-guided manifold anchors, it aligns the generative process with the geometry of real temporal data and supports parallel synthesis.",
      bibtex: `@inproceedings{li2026sdflow,
  title={SDFlow: Similarity-Driven Flow Matching for Time Series Generation},
  author={Li, Wei and Feng, Shibo and Wu, Pengcheng and Gao, Xingyu and Wu, Min and Zhao, Peilin},
  booktitle={Advances in Neural Information Processing Systems},
  year={2026},
  eprint={2605.05736},
  archivePrefix={arXiv},
  url={https://arxiv.org/abs/2605.05736}
}`
    },
    {
      title: "ClusterPatchTST: Uncertainty-Aware Causal Clustering for Heterogeneous Time Series Forecasting",
      display_order: 4,
      authors: "<strong>Li, W.</strong>",
      venue: "International Conference on Database Systems for Advanced Applications (DASFAA 2026)",
      year: 2026,
      month: 2,
      badges: [{ type: "ccf", text: "CCF-B" }, { type: "paper", text: "Full Paper" }, { type: "oral", text: "Oral" }, { type: "author", text: "Sole Author" }],
      links: [
        { type: "doi", label: "DOI", url: "https://doi.org/10.1007/978-981-92-0372-7_31" },
        { type: "blog", url: "/2026/02/04/DASFAA2026Accepted/" }
      ],
      id: "clusterpatchtst",
      thumbnail: "clusterpatchtst.png",
      summary: "Combines causal clustering and uncertainty modeling to address structural differences between series in forecasting.",
      abstract: "Uses causal clustering to capture cross-series structural heterogeneity and uncertainty modeling to improve robust and reliable forecasting.",
      bibtex: `@inproceedings{li2026clusterpatchtst,
  title={ClusterPatchTST: Uncertainty-Aware Causal Clustering for Heterogeneous Time Series Forecasting},
  author={Li, Wei},
  booktitle={International Conference on Database Systems for Advanced Applications},
  pages={506--521},
  year={2026},
  doi={10.1007/978-981-92-0372-7_31},
  url={https://doi.org/10.1007/978-981-92-0372-7_31}
}`
    },
    {
      title: "ScatterFusion: A Hierarchical Scattering Transform Framework for Enhanced Time Series Forecasting",
      display_order: 6,
      authors: "<strong>Li, W.</strong>",
      venue: "IEEE International Conference on Acoustics, Speech, and Signal Processing (ICASSP 2026)",
      year: 2026,
      month: 1,
      badges: [{ type: "ccf", text: "CCF-B" }, { type: "author", text: "Sole Author" }],
      links: [
        { type: "doi", label: "DOI", url: "https://doi.org/10.1109/ICASSP55912.2026.11462616" },
        { type: "blog", url: "/2026/01/24/ICASSP2026Accepted/" }
      ],
      id: "scatterfusion",
      thumbnail: "scatterfusion.png",
      abstract: "Combines hierarchical scattering transforms with multiscale fusion to extract stable time-frequency representations under noise and scale variation.",
      bibtex: `@inproceedings{li2026scatterfusion,
  title={ScatterFusion: A Hierarchical Scattering Transform Framework for Enhanced Time Series Forecasting},
  author={Li, Wei},
  booktitle={IEEE International Conference on Acoustics, Speech, and Signal Processing},
  year={2026},
  doi={10.1109/ICASSP55912.2026.11462616},
  url={https://doi.org/10.1109/ICASSP55912.2026.11462616}
}`
    },
    {
      title: "AWGformer: Adaptive Wavelet-Guided Transformer for Multi-Resolution Time Series Forecasting",
      display_order: 7,
      authors: "<strong>Li, W.</strong>",
      venue: "IEEE International Conference on Acoustics, Speech, and Signal Processing (ICASSP 2026)",
      year: 2026,
      month: 1,
      badges: [{ type: "ccf", text: "CCF-B" }, { type: "author", text: "Sole Author" }],
      links: [
        { type: "doi", label: "DOI", url: "https://doi.org/10.1109/ICASSP55912.2026.11461228" },
        { type: "arxiv", url: "https://arxiv.org/abs/2601.20409" },
        { type: "blog", url: "/2026/01/24/ICASSP2026Accepted/" }
      ],
      id: "awgformer",
      thumbnail: "awgformer.png",
      abstract: "Integrates adaptive wavelet decomposition, cross-scale fusion, and frequency-aware attention with Transformers for multi-resolution time series forecasting.",
      bibtex: `@inproceedings{li2026awgformer,
  title={AWGformer: Adaptive Wavelet-Guided Transformer for Multi-Resolution Time Series Forecasting},
  author={Li, Wei},
  booktitle={IEEE International Conference on Acoustics, Speech, and Signal Processing},
  year={2026},
  doi={10.1109/ICASSP55912.2026.11461228},
  url={https://doi.org/10.1109/ICASSP55912.2026.11461228}
}`
    },
    {
      title: "TimeFlowDiffuser: A Hierarchical Diffusion Framework with Adaptive Context Sampling for Multi-horizon Time Series Forecasting",
      display_order: 9,
      authors: "<strong>Li, W.</strong>",
      venue: "International Conference on Artificial Neural Networks (ICANN 2025)",
      year: 2025,
      month: 6,
      badges: [{ type: "ccf", text: "CCF-C" }, { type: "oral", text: "Oral" }, { type: "author", text: "Sole Author" }],
      links: [{ type: "doi", label: "DOI", url: "https://doi.org/10.1007/978-3-032-04549-2_20" }],
      id: "timeflowdiffuser",
      thumbnail: "timeflowdiffuser.png",
      abstract: "Introduces a hierarchical diffusion framework with adaptive context sampling to capture multiscale temporal dependencies across multiple forecast horizons.",
      bibtex: `@inproceedings{li2025timeflowdiffuser,
  title={TimeFlowDiffuser: A Hierarchical Diffusion Framework with Adaptive Context Sampling for Multi-horizon Time Series Forecasting},
  author={Li, Wei},
  booktitle={International Conference on Artificial Neural Networks},
  pages={241--252},
  year={2025},
  organization={Springer}
}`
    },
    {
      title: "SWIFT: State-space Wavelet Integrated Forecasting Technology for Enhanced Time Series Prediction",
      display_order: 8,
      authors: "<strong>Li, W.</strong>",
      venue: "International Conference on Artificial Neural Networks (ICANN 2025)",
      year: 2025,
      month: 6,
      badges: [{ type: "ccf", text: "CCF-C" }, { type: "oral", text: "Oral" }, { type: "author", text: "Sole Author" }],
      links: [
        { type: "doi", label: "DOI", url: "https://doi.org/10.1007/978-3-032-04549-2_3" },
        { type: "github", url: "https://github.com/William-Liwei/SWIFT" },
        { type: "blog", url: "/2025/06/25/SWIFT/" }
      ],
      id: "swift",
      thumbnail: "swift.png",
      abstract: "Combines state-space modeling with wavelet-based multiscale decomposition to learn stable temporal representations for long-horizon forecasting.",
      bibtex: `@inproceedings{li2025swift,
  title={SWIFT: State-Space Wavelet Integrated Forecasting Technology for Enhanced Time Series Prediction},
  author={Li, Wei},
  booktitle={International Conference on Artificial Neural Networks},
  pages={29--40},
  year={2025},
  organization={Springer}
}`
    },
    {
      title: "EnergyPatchTST: Multi-scale Time Series Transformers with Uncertainty Estimation for Energy Forecasting",
      display_order: 5,
      authors: "<strong>Li, W.</strong>, Wang, Z., Sun, Q., Gao, Q., & Yang, F.",
      venue: "International Conference on Intelligent Computing (ICIC 2025)",
      year: 2025,
      month: 5,
      badges: [{ type: "ccf", text: "CCF-C" }, { type: "oral", text: "Oral" }, { type: "author", text: "First Author" }],
      links: [
        { type: "doi", label: "DOI", url: "https://doi.org/10.1007/978-981-96-9815-8_27" },
        { type: "github", url: "https://github.com/William-Liwei/EnergyPatchTST" },
        { type: "blog", url: "/2025/05/31/EnergyPatchTST/" }
      ],
      id: "energypatchtst",
      thumbnail: "energypatchtst.png",
      summary: "Pairs multiscale temporal modeling with uncertainty estimation to forecast energy demand and describe the reliability of predictions.",
      abstract: "Combines multiscale Patch Transformers with uncertainty estimation for energy forecasting; the platform received a software copyright and 300+ GitHub stars.",
      bibtex: `@inproceedings{li2025energypatchtst,
  title={EnergyPatchTST: Multi-scale Time Series Transformers with Uncertainty Estimation for Energy Forecasting},
  author={Li, Wei and Wang, Zixin and Sun, Qizheng and Gao, Qixiang and Yang, Fenglei},
  booktitle={International Conference on Intelligent Computing},
  pages={319--330},
  year={2025},
  organization={Springer}
}`
    },
    {
      title: "LWSpace: A Multi-scale State Space Framework for Enhanced Time Series Forecasting",
      display_order: 10,
      authors: "<strong>Li, W.</strong>",
      venue: "International Conference on Intelligent Computing (ICIC 2025)",
      year: 2025,
      month: 5,
      badges: [{ type: "ccf", text: "CCF-C" }, { type: "oral", text: "Oral" }, { type: "author", text: "Sole Author" }],
      links: [{ type: "doi", label: "DOI", url: "https://doi.org/10.1007/978-981-96-9815-8_25" }],
      id: "lwspace",
      thumbnail: "lwspace.png",
      abstract: "Proposes a lightweight multiscale state-space architecture for efficient time series forecasting.",
      bibtex: `@inproceedings{li2025lwspace,
  title={LWSpace: A Multi-scale State Space Framework for Enhanced Time Series Forecasting},
  author={Li, Wei},
  booktitle={International Conference on Intelligent Computing},
  pages={295--306},
  year={2025},
  organization={Springer}
}`
    },
    {
      title: "Olympic Medal Prediction via Adaptive Triple-Fusion: Combining AAC Model with ARIMA-State Space Dynamics",
      display_order: 11,
      authors: "<strong>Li, W.</strong>, Wang, Z., Gao, Q., & Yang, F.",
      venue: "International Conference on Applied Mathematics, Modelling and Intelligent Computing (CAMMIC 2025)",
      year: 2025,
      month: 3,
      badges: [{ type: "ccf", text: "EI Index" }, { type: "poster", text: "Poster" }, { type: "author", text: "First Author" }],
      links: [{ type: "doi", label: "DOI", url: "https://doi.org/10.1145/3745533.3745645" }],
      id: "olympic",
      thumbnail: "olympic.png",
      abstract: "Combines adaptive triple-fusion modeling with ARIMA-state space dynamics to forecast national Olympic medal counts.",
      bibtex: `@inproceedings{li2025olympic,
  title={Olympic Medal Prediction via Adaptive Triple-Fusion: Combining AAC Model with ARIMA-State Space Dynamics},
  author={Li, Wei and Wang, Zixin and Gao, Qixiang and Yang, Fenglei},
  booktitle={Proceedings of the 2025 5th International Conference on Applied Mathematics, Modelling and Intelligent Computing},
  pages={699--703},
  year={2025}
}`
    }
  ],
  engagement: [
    {
      type: "Reviewing",
      icon: "review",
      title: "Academic Service",
      items: [
        { event: "Conference on Neural Information Processing Systems (NeurIPS 2026)", role: "Ethics Reviewer (Invited)" },
        { event: "AAAI Conference on Artificial Intelligence (AAAI 2027)", role: "Program Committee Member / Reviewer (Invited)" },
        { event: "Neural Networks (Q1, CCF-B)", role: "Reviewer (Invited)" },
        { event: "AAAI Conference on Artificial Intelligence (AAAI 2026)", role: "Reviewer" },
        { event: "IEEE International Conference on Acoustics, Speech, and Signal Processing (ICASSP 2027)", role: "Reviewer (Invited)" },
        { event: "Knowledge-Based Systems (Q1, CCF-C)", role: "Reviewer (Invited)" },
        { event: "International Conference on Artificial Neural Networks (ICANN 2026)", role: "Reviewer (Invited)" },
        { event: "International Conference on Artificial Neural Networks (ICANN 2025)", role: "Reviewer (3 submissions)" },
        { event: "Ain Shams Engineering Journal (Q1)", role: "Reviewer (Invited)" },
        { event: "Frontiers in Physics (Interdisciplinary Physics)", role: "Reviewer (Invited)" }
      ]
    },
    {
      type: "Talks",
      icon: "talk",
      title: "Talks & Presentations",
      items: [
        { event: "Poster Presentation at NeurIPS 2026", role: 'Presented "SDFlow"' },
        { event: "Poster Presentation at KDD 2026", role: 'Presented "APCL"' },
        { event: "Oral Presentation at DASFAA 2026", role: 'Presented "ClusterPatchTST"' },
        { event: "Poster Presentation at ICASSP 2026", role: 'Presented "ScatterFusion" and "AWGformer"' },
        { event: "Oral Presentation at ICANN 2025", role: 'Presented "TimeFlowDiffuser" and "SWIFT"' },
        { event: "Oral Presentation at ICIC 2025", role: 'Presented "LWSpace" and "EnergyPatchTST"' },
        { event: "Undergraduate Cohort Seminar, Shanghai University", role: "Invited speaker on undergraduate research and academic planning" }
      ]
    },
    {
      type: "Leadership",
      icon: "leadership",
      title: "Leadership & University Service",
      items: [
        { event: "Head of Management Dept., School Youth League Committee", role: "School" },
        { event: "Class League Branch Secretary", role: "Shanghai University" }
      ]
    }
  ],
  projects: [
    { title: "CCF Online Academic Conference Portal", desc: "Independently developed and deployed an online portal that scrapes and integrates data from multiple sources to provide researchers with efficient access to academic conference information.", tags: ["Independent Project", "Scrapy", "JavaScript"], links: [{ type: "live_demo", url: "/ccf/" }] },
    { title: "SHU Prophet: Time-Series Data & Decision Workbench", desc: "Built an interactive time-series workbench bridging our APCL and SDFlow research to discover rare operating regimes, synthesize targeted series, validate fidelity on holdout data, and export reproducible evaluation reports.", tags: ["Time Series", "Data Synthesis", "Full-Stack", "Workbench"], links: [{ type: "live_demo", label: "Project page", url: "https://william-liwei.github.io/shuprophet/" }, { type: "github", url: "https://github.com/William-Liwei/shuprophet" }] },
    { title: "Cloud-Based Course Planning & Review Analysis System", desc: "Led a cloud-hosted course planning platform pairing workflow automation with LLM-based sentiment analysis of student course reviews. Awarded Second Prize in the Shanghai Collegiate Cloud Computing Application Contest.", tags: ["Project Lead", "Flask", "Playwright", "Cloud Computing"], links: [] },
    { title: "Cultural Heritage Database System", desc: "Developed a digital management platform for the University's Key Laboratory of Silicate Cultural Heritage, supporting multi-source data entry, retrieval, and visualization.", tags: ["Database Design", "MySQL", "Data Visualization"], links: [] },
    { title: "Smart Parking IoT Platform", desc: "Designed and built a full-stack IoT parking solution, enabling real-time parking availability queries, reservations, and payments. Awarded Gold Medal at a university innovation competition.", tags: ["IoT", "Full-Stack", "Python", "Flask"], links: [] },
    { title: "Research on Product Assembly Strategy Optimization", desc: "Led a research project applying Bayesian decision networks and genetic algorithms to optimize complex assembly strategies for products with variable components and processes.", tags: ["Optimization", "Bayesian Networks", "Genetic Algorithms"], links: [] }
  ],
  honors: [
    { year: 2026, month: 10, name: "NeurIPS 2026 Financial Assistance Award", level: "Neural Information Processing Foundation" },
    { year: 2026, month: 10, name: "National Scholarship", level: "Ministry of Education of China" },
    { year: 2026, month: 11, name: "Baosteel Scholarship", level: "Baosteel Education Foundation" },
    { year: 2026, month: 5, name: "ASC Student Supercomputer Challenge", level: "International First Prize" },
    { year: 2026, month: 1, name: "Xiaomi Scholarship", level: "Xiaomi Foundation" },
    { year: 2025, month: 12, name: "Baidu Star Programming Contest", level: "Finalist" },
    { year: 2025, month: 11, name: "Special Class Scholarship for Academic Excellence", level: "Shanghai University (Top-tier)" },
    { year: 2025, month: 9, name: "Shanghai Scholarship", level: "Shanghai Municipal Government" },
    { year: 2025, month: 8, name: "Baidu Star Programming Contest - Talent Track", level: "National First Prize" },
    { year: 2025, month: 8, name: "MaTiBei Collegiate Programming Contest", level: "National First Prize" },
    { year: 2025, month: 7, name: "Information Security and Countermeasures Contest", level: "National Second Prize" },
    { year: 2025, month: 1, name: "'Jie-Yi' Student Leadership Scholarship", level: "School of Computer Engineering and Science" },
    { year: 2024, month: 11, name: "'E-Cloud Cup' Shanghai Collegiate Cloud Computing Application Contest", level: "Second Prize" },
    { year: 2024, month: 10, name: "Special Class Scholarship for Academic Excellence", level: "Shanghai University (Top-tier)" },
    { year: 2024, month: 7, name: "China 'Internet+' Innovation Competition", level: "Gold Medal (University Level)" },
    { year: 2024, month: 10, name: "Undergraduate Academic Forum", level: "Second Prize" }
  ],
  experience: [
    {
      type: "Research",
      title: "Long Time-Series Generation",
      affiliation: "Research Collaboration | Advisors: <strong>Prof. Peilin Zhao</strong> (SJTU) & <strong>Dr. Shibo Feng</strong> (NTU)",
      display_order: 1,
      year_start: 2025,
      month_start: 10,
      year_end: 2026,
      month_end: 9,
      details: [
        "Co-led <strong>SDFlow (NeurIPS 2026)</strong> as first-listed co-first author: similarity-driven, non-autoregressive Flow Matching in a low-rank VQ latent space for long-horizon generation.",
        "Extended the line to multiscale discrete representations with <strong>UniFlow</strong> (arXiv preprint, co-first author), covering method design, implementation, and evaluation."
      ]
    },
    {
      type: "Research",
      title: "LLM-Based Multimodal Time-Series Alignment",
      affiliation: "Research Collaboration | Advisors: <strong>Prof. Xiaofan Li</strong> (Nanjing University) & <strong>Dr. Jingge Xiao</strong> (Leibniz University Hannover)",
      display_order: 2,
      year_start: 2026,
      month_start: 2,
      year_end: 2026,
      month_end: 9,
      details: [
        "Co-led <strong>ProtoFlowTS (AAAI 2027, Main Technical Track)</strong> as first-listed co-first author: semantic prototype retrieval, latent-space localization, and residual Flow Matching for text-conditioned time-series generation."
      ]
    },
    {
      type: "Research",
      title: "Pattern Recognition & Machine Learning",
      affiliation: "Research Study | Mentor: <strong>Prof. Yuchun Fang</strong> (Shanghai University)",
      display_order: 3,
      year_start: 2025,
      month_start: 10,
      year_end: 2026,
      month_end: 9,
      details: [
        "Studied pattern recognition and machine learning, with a focus on sign-language recognition, sequence modeling, and transferring time-series methods."
      ]
    },
    {
      type: "Research",
      title: "Time-Series Forecasting & Deep Learning",
      affiliation: "Research Study | Mentor: <strong>Prof. Fenglei Yang</strong> (Shanghai University)",
      display_order: 6,
      year_start: 2024,
      month_start: 1,
      year_end: 2024,
      month_end: 8,
      details: [
        "Worked on multiscale forecasting with SSM and Transformer architectures, building the modeling, experimentation, and writing foundation for later work such as EnergyPatchTST (ICIC 2025)."
      ]
    },
    {
      type: "Part-time",
      title: "LLM Capability Enhancement & Alignment",
      affiliation: "ByteDance | Xpert Program",
      display_order: 4,
      year_start: 2025,
      month_start: 8,
      year_end: null,
      month_end: null,
      details: [
        "Contribute to supervised fine-tuning and model evaluation for reasoning, search, tool use, and safety alignment."
      ]
    },
    {
      type: "Research",
      title: "Cultural Heritage Data Management",
      affiliation: "Undergraduate Researcher | Key Laboratory of Silicate Cultural Heritage Protection, Shanghai University | Advisor: <strong>Prof. Shunbo Hu</strong>",
      display_order: 5,
      year_start: 2024,
      month_start: 3,
      year_end: 2025,
      month_end: 12,
      details: [
        "Developed a specialized database using MySQL and Streamlit for managing cultural heritage data (Buddhist head sculptures).",
        "Participated in data analysis and management tasks related to cultural relic preservation."
      ]
    }
  ]
};
