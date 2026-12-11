/* Built-in list of Colombo Stock Exchange companies, used for symbol suggestions and to fill in the
   company name and sector. It's a starting point, not an official list: companies list, delist and
   rename, so check the CSE website if something looks wrong. Stocks you add yourself always come first.
   Format: [symbol, company name, sector]. Sectors match the ones Stockbook uses. */
window.CSE_COMPANIES = [
  // Banks
  ['COMB.N0000', 'Commercial Bank of Ceylon', 'Banks'],
  ['COMB.X0000', 'Commercial Bank of Ceylon (non-voting)', 'Banks'],
  ['HNB.N0000', 'Hatton National Bank', 'Banks'],
  ['HNB.X0000', 'Hatton National Bank (non-voting)', 'Banks'],
  ['SAMP.N0000', 'Sampath Bank', 'Banks'],
  ['SEYB.N0000', 'Seylan Bank', 'Banks'],
  ['SEYB.X0000', 'Seylan Bank (non-voting)', 'Banks'],
  ['NDB.N0000', 'National Development Bank', 'Banks'],
  ['DFCC.N0000', 'DFCC Bank', 'Banks'],
  ['NTB.N0000', 'Nations Trust Bank', 'Banks'],
  ['PABC.N0000', 'Pan Asia Banking Corporation', 'Banks'],
  ['UBC.N0000', 'Union Bank of Colombo', 'Banks'],
  ['ABL.N0000', 'Amana Bank', 'Banks'],
  ['HDFC.N0000', 'Housing Development Finance Corporation Bank', 'Banks'],
  ['SDB.N0000', 'Sanasa Development Bank', 'Banks'],

  // Diversified holdings
  ['JKH.N0000', 'John Keells Holdings', 'Diversified'],
  ['HAYL.N0000', 'Hayleys', 'Diversified'],
  ['LOLC.N0000', 'LOLC Holdings', 'Diversified'],
  ['SPEN.N0000', 'Aitken Spence', 'Diversified'],
  ['RICH.N0000', 'Richard Pieris and Company', 'Diversified'],
  ['MELS.N0000', 'Melstacorp', 'Diversified'],
  ['HHL.N0000', 'Hemas Holdings', 'Diversified'],
  ['CARS.N0000', 'Carson Cumberbatch', 'Diversified'],
  ['VONE.N0000', 'Vallibel One', 'Diversified'],
  ['SUN.N0000', 'Sunshine Holdings', 'Diversified'],
  ['BRWN.N0000', 'Brown and Company', 'Diversified'],
  ['CIC.N0000', 'CIC Holdings', 'Diversified'],
  ['CIC.X0000', 'CIC Holdings (non-voting)', 'Diversified'],

  // Telecom
  ['DIAL.N0000', 'Dialog Axiata', 'Telecom'],
  ['SLTL.N0000', 'Sri Lanka Telecom', 'Telecom'],

  // Manufacturing & materials
  ['TKYO.N0000', 'Tokyo Cement Company (Lanka)', 'Manufacturing'],
  ['TKYO.X0000', 'Tokyo Cement Company (Lanka) (non-voting)', 'Manufacturing'],
  ['RCL.N0000', 'Royal Ceramics Lanka', 'Manufacturing'],
  ['LWL.N0000', 'Lanka Walltiles', 'Manufacturing'],
  ['CERA.N0000', 'Lanka Ceramic', 'Manufacturing'],
  ['DIPD.N0000', 'Dipped Products', 'Manufacturing'],
  ['TJL.N0000', 'Teejay Lanka', 'Manufacturing'],
  ['MGT.N0000', 'Hayleys Fabric', 'Manufacturing'],
  ['HAYC.N0000', 'Haycarb', 'Materials'],
  ['ALUM.N0000', 'Alumex', 'Materials'],
  ['PARQ.N0000', 'Swisstek (Ceylon)', 'Materials'],

  // Capital goods
  ['ACL.N0000', 'ACL Cables', 'Capital Goods'],
  ['KCAB.N0000', 'Kelani Cables', 'Capital Goods'],
  ['AEL.N0000', 'Access Engineering', 'Capital Goods'],
  ['CIND.N0000', 'Central Industries', 'Capital Goods'],

  // Consumer
  ['CTC.N0000', 'Ceylon Tobacco Company', 'Consumer'],
  ['CARG.N0000', 'Cargills (Ceylon)', 'Consumer'],
  ['SINS.N0000', 'Singer (Sri Lanka)', 'Consumer'],
  ['ABAN.N0000', 'Abans Electricals', 'Consumer'],

  // Beverage & food
  ['DIST.N0000', 'Distilleries Company of Sri Lanka', 'Beverage & Food'],
  ['LION.N0000', 'Lion Brewery (Ceylon)', 'Beverage & Food'],
  ['BREW.N0000', 'Ceylon Beverage Holdings', 'Beverage & Food'],
  ['CCS.N0000', 'Ceylon Cold Stores', 'Beverage & Food'],
  ['KFP.N0000', 'Keells Food Products', 'Beverage & Food'],
  ['NEST.N0000', 'Nestle Lanka', 'Beverage & Food'],
  ['BFL.N0000', 'Bairaha Farms', 'Beverage & Food'],

  // Energy & utilities
  ['LIOC.N0000', 'Lanka IOC', 'Energy'],
  ['LLUB.N0000', 'Chevron Lubricants Lanka', 'Energy'],
  ['LGL.N0000', 'Laugfs Gas', 'Energy'],
  ['VPEL.N0000', 'Vidullanka', 'Utilities'],
  ['WIND.N0000', 'Windforce', 'Utilities'],
  ['HPWR.N0000', 'Resus Energy', 'Utilities'],

  // Insurance
  ['CINS.N0000', 'Ceylinco Insurance', 'Insurance'],
  ['CINS.X0000', 'Ceylinco Insurance (non-voting)', 'Insurance'],
  ['AAIC.N0000', 'Softlogic Life Insurance', 'Insurance'],
  ['HASU.N0000', 'HNB Assurance', 'Insurance'],
  ['UAL.N0000', 'Union Assurance', 'Insurance'],
  ['JINS.N0000', 'Janashakthi Insurance', 'Insurance'],

  // Finance & leasing
  ['CFIN.N0000', 'Central Finance Company', 'Finance'],
  ['PLC.N0000', "People's Leasing & Finance", 'Finance'],
  ['VFIN.N0000', 'Vallibel Finance', 'Finance'],
  ['COCR.N0000', 'Commercial Credit and Finance', 'Finance'],
  ['CDB.N0000', 'Citizens Development Business Finance', 'Finance'],

  // Hotels & travel
  ['AHPL.N0000', 'Asian Hotels and Properties', 'Hotels & Travel'],
  ['AHUN.N0000', 'Aitken Spence Hotel Holdings', 'Hotels & Travel'],
  ['TRAN.N0000', 'Trans Asia Hotels', 'Hotels & Travel'],
  ['KHL.N0000', 'John Keells Hotels', 'Hotels & Travel'],
  ['TAJ.N0000', 'Taj Lanka Hotels', 'Hotels & Travel'],
  ['EDEN.N0000', 'Eden Hotel Lanka', 'Hotels & Travel'],
  ['GHLL.N0000', 'Galadari Hotels (Lanka)', 'Hotels & Travel'],
  ['SHOT.N0000', 'Serendib Hotels', 'Hotels & Travel'],

  // Healthcare
  ['ASIR.N0000', 'Asiri Hospital Holdings', 'Healthcare'],
  ['NHL.N0000', 'Nawaloka Hospitals', 'Healthcare'],
  ['LHCL.N0000', 'The Lanka Hospitals Corporation', 'Healthcare'],
  ['CHL.N0000', 'Ceylon Hospitals (Durdans)', 'Healthcare'],

  // Real estate
  ['OSEA.N0000', 'Overseas Realty (Ceylon)', 'Real Estate'],
  ['CLND.N0000', 'Colombo Land and Development Company', 'Real Estate'],

  // Plantations
  ['WATA.N0000', 'Watawala Plantations', 'Plantations'],
  ['KAHA.N0000', 'Kahawatte Plantations', 'Plantations'],
  ['KGAL.N0000', 'Kegalle Plantations', 'Plantations'],
  ['KVAL.N0000', 'Kelani Valley Plantations', 'Plantations'],
  ['BOPL.N0000', 'Bogawantalawa Tea Estates', 'Plantations'],
  ['HAPU.N0000', 'Hapugastenne Plantations', 'Plantations'],
  ['AGAL.N0000', 'Agalawatte Plantations', 'Plantations'],
  ['MASK.N0000', 'Maskeliya Plantations', 'Plantations'],
  ['BALA.N0000', 'Balangoda Plantations', 'Plantations'],
  ['TPL.N0000', 'Talawakelle Tea Estates', 'Plantations'],
  ['UDPL.N0000', 'Udapussellawa Plantations', 'Plantations'],
  ['ELPL.N0000', 'Elpitiya Plantations', 'Plantations'],
  ['NAMU.N0000', 'Namunukula Plantations', 'Plantations'],
  ['MADU.N0000', 'Madulsima Plantations', 'Plantations']
];
