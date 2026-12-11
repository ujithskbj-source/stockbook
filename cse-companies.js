/* Built-in list of Colombo Stock Exchange companies, used for symbol suggestions and to fill in the
   company name and sector. It's a starting point, not an official list: companies list, delist and
   rename, so check the CSE website if something looks wrong. Stocks you add yourself always come first.
   Format: [symbol, company name, sector]. Names are written as the CSE does, e.g. "Capital Alliance PLC". Sectors match the ones Stockbook uses. */
window.CSE_COMPANIES = [
  // Banks
  ['COMB.N0000', 'Commercial Bank of Ceylon PLC', 'Banks'],
  ['COMB.X0000', 'Commercial Bank of Ceylon PLC (non-voting)', 'Banks'],
  ['HNB.N0000', 'Hatton National Bank PLC', 'Banks'],
  ['HNB.X0000', 'Hatton National Bank PLC (non-voting)', 'Banks'],
  ['SAMP.N0000', 'Sampath Bank PLC', 'Banks'],
  ['SEYB.N0000', 'Seylan Bank PLC', 'Banks'],
  ['SEYB.X0000', 'Seylan Bank PLC (non-voting)', 'Banks'],
  ['NDB.N0000', 'National Development Bank PLC', 'Banks'],
  ['DFCC.N0000', 'DFCC Bank PLC', 'Banks'],
  ['NTB.N0000', 'Nations Trust Bank PLC', 'Banks'],
  ['PABC.N0000', 'Pan Asia Banking Corporation PLC', 'Banks'],
  ['UBC.N0000', 'Union Bank of Colombo PLC', 'Banks'],
  ['ABL.N0000', 'Amana Bank PLC', 'Banks'],
  ['HDFC.N0000', 'Housing Development Finance Corporation Bank PLC', 'Banks'],
  ['SDB.N0000', 'Sanasa Development Bank PLC', 'Banks'],

  // Diversified holdings
  ['JKH.N0000', 'John Keells Holdings PLC', 'Diversified'],
  ['HAYL.N0000', 'Hayleys PLC', 'Diversified'],
  ['LOLC.N0000', 'LOLC Holdings PLC', 'Diversified'],
  ['SPEN.N0000', 'Aitken Spence PLC', 'Diversified'],
  ['RICH.N0000', 'Richard Pieris and Company PLC', 'Diversified'],
  ['MELS.N0000', 'Melstacorp PLC', 'Diversified'],
  ['HHL.N0000', 'Hemas Holdings PLC', 'Diversified'],
  ['CARS.N0000', 'Carson Cumberbatch PLC', 'Diversified'],
  ['VONE.N0000', 'Vallibel One PLC', 'Diversified'],
  ['SUN.N0000', 'Sunshine Holdings PLC', 'Diversified'],
  ['BRWN.N0000', 'Brown and Company PLC', 'Diversified'],
  ['CIC.N0000', 'CIC Holdings PLC', 'Diversified'],
  ['CIC.X0000', 'CIC Holdings PLC (non-voting)', 'Diversified'],

  // Telecom
  ['DIAL.N0000', 'Dialog Axiata PLC', 'Telecom'],
  ['SLTL.N0000', 'Sri Lanka Telecom PLC', 'Telecom'],

  // Manufacturing & materials
  ['TKYO.N0000', 'Tokyo Cement Company (Lanka) PLC', 'Manufacturing'],
  ['TKYO.X0000', 'Tokyo Cement Company (Lanka) PLC (non-voting)', 'Manufacturing'],
  ['RCL.N0000', 'Royal Ceramics Lanka PLC', 'Manufacturing'],
  ['LWL.N0000', 'Lanka Walltiles PLC', 'Manufacturing'],
  ['CERA.N0000', 'Lanka Ceramic PLC', 'Manufacturing'],
  ['DIPD.N0000', 'Dipped Products PLC', 'Manufacturing'],
  ['TJL.N0000', 'Teejay Lanka PLC', 'Manufacturing'],
  ['MGT.N0000', 'Hayleys Fabric PLC', 'Manufacturing'],
  ['HAYC.N0000', 'Haycarb PLC', 'Materials'],
  ['ALUM.N0000', 'Alumex PLC', 'Materials'],
  ['PARQ.N0000', 'Swisstek (Ceylon) PLC', 'Materials'],

  // Capital goods
  ['ACL.N0000', 'ACL Cables PLC', 'Capital Goods'],
  ['KCAB.N0000', 'Kelani Cables PLC', 'Capital Goods'],
  ['AEL.N0000', 'Access Engineering PLC', 'Capital Goods'],
  ['CIND.N0000', 'Central Industries PLC', 'Capital Goods'],

  // Consumer
  ['CTC.N0000', 'Ceylon Tobacco Company PLC', 'Consumer'],
  ['CARG.N0000', 'Cargills (Ceylon) PLC', 'Consumer'],
  ['SINS.N0000', 'Singer (Sri Lanka) PLC', 'Consumer'],
  ['ABAN.N0000', 'Abans Electricals PLC', 'Consumer'],

  // Beverage & food
  ['DIST.N0000', 'Distilleries Company of Sri Lanka PLC', 'Beverage & Food'],
  ['LION.N0000', 'Lion Brewery (Ceylon) PLC', 'Beverage & Food'],
  ['BREW.N0000', 'Ceylon Beverage Holdings PLC', 'Beverage & Food'],
  ['CCS.N0000', 'Ceylon Cold Stores PLC', 'Beverage & Food'],
  ['KFP.N0000', 'Keells Food Products PLC', 'Beverage & Food'],
  ['NEST.N0000', 'Nestle Lanka PLC', 'Beverage & Food'],
  ['BFL.N0000', 'Bairaha Farms PLC', 'Beverage & Food'],

  // Energy & utilities
  ['LIOC.N0000', 'Lanka IOC PLC', 'Energy'],
  ['LLUB.N0000', 'Chevron Lubricants Lanka PLC', 'Energy'],
  ['LGL.N0000', 'Laugfs Gas PLC', 'Energy'],
  ['VPEL.N0000', 'Vidullanka PLC', 'Utilities'],
  ['WIND.N0000', 'Windforce PLC', 'Utilities'],
  ['HPWR.N0000', 'Resus Energy PLC', 'Utilities'],

  // Insurance
  ['CINS.N0000', 'Ceylinco Insurance PLC', 'Insurance'],
  ['CINS.X0000', 'Ceylinco Insurance PLC (non-voting)', 'Insurance'],
  ['AAIC.N0000', 'Softlogic Life Insurance PLC', 'Insurance'],
  ['HASU.N0000', 'HNB Assurance PLC', 'Insurance'],
  ['UAL.N0000', 'Union Assurance PLC', 'Insurance'],
  ['JINS.N0000', 'Janashakthi Insurance PLC', 'Insurance'],

  // Finance & leasing
  ['CFIN.N0000', 'Central Finance Company PLC', 'Finance'],
  ['PLC.N0000', "People's Leasing & Finance PLC", 'Finance'],
  ['VFIN.N0000', 'Vallibel Finance PLC', 'Finance'],
  ['COCR.N0000', 'Commercial Credit and Finance PLC', 'Finance'],
  ['CDB.N0000', 'Citizens Development Business Finance PLC', 'Finance'],

  // Hotels & travel
  ['AHPL.N0000', 'Asian Hotels and Properties PLC', 'Hotels & Travel'],
  ['AHUN.N0000', 'Aitken Spence Hotel Holdings PLC', 'Hotels & Travel'],
  ['TRAN.N0000', 'Trans Asia Hotels PLC', 'Hotels & Travel'],
  ['KHL.N0000', 'John Keells Hotels PLC', 'Hotels & Travel'],
  ['TAJ.N0000', 'Taj Lanka Hotels PLC', 'Hotels & Travel'],
  ['EDEN.N0000', 'Eden Hotel Lanka PLC', 'Hotels & Travel'],
  ['GHLL.N0000', 'Galadari Hotels (Lanka) PLC', 'Hotels & Travel'],
  ['SHOT.N0000', 'Serendib Hotels PLC', 'Hotels & Travel'],

  // Healthcare
  ['ASIR.N0000', 'Asiri Hospital Holdings PLC', 'Healthcare'],
  ['NHL.N0000', 'Nawaloka Hospitals PLC', 'Healthcare'],
  ['LHCL.N0000', 'The Lanka Hospitals Corporation PLC', 'Healthcare'],
  ['CHL.N0000', 'Ceylon Hospitals (Durdans) PLC', 'Healthcare'],

  // Real estate
  ['OSEA.N0000', 'Overseas Realty (Ceylon) PLC', 'Real Estate'],
  ['CLND.N0000', 'Colombo Land and Development Company PLC', 'Real Estate'],

  // Plantations
  ['WATA.N0000', 'Watawala Plantations PLC', 'Plantations'],
  ['KAHA.N0000', 'Kahawatte Plantations PLC', 'Plantations'],
  ['KGAL.N0000', 'Kegalle Plantations PLC', 'Plantations'],
  ['KVAL.N0000', 'Kelani Valley Plantations PLC', 'Plantations'],
  ['BOPL.N0000', 'Bogawantalawa Tea Estates PLC', 'Plantations'],
  ['HAPU.N0000', 'Hapugastenne Plantations PLC', 'Plantations'],
  ['AGAL.N0000', 'Agalawatte Plantations PLC', 'Plantations'],
  ['MASK.N0000', 'Maskeliya Plantations PLC', 'Plantations'],
  ['BALA.N0000', 'Balangoda Plantations PLC', 'Plantations'],
  ['TPL.N0000', 'Talawakelle Tea Estates PLC', 'Plantations'],
  ['UDPL.N0000', 'Udapussellawa Plantations PLC', 'Plantations'],
  ['ELPL.N0000', 'Elpitiya Plantations PLC', 'Plantations'],
  ['NAMU.N0000', 'Namunukula Plantations PLC', 'Plantations'],
  ['MADU.N0000', 'Madulsima Plantations PLC', 'Plantations']
];
