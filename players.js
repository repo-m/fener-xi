'use strict';
// Fenerbahçe legends and notable players. Eras are only exact where well known;
// otherwise a decade is given on purpose ("1990'lar").
(function (global) {
  const P = (id, name, era, pos) => ({ id, name, era, pos });
  const PLAYERS = [
    // Kaleciler
    P('rustu', 'Rüştü Reçber', "1990'lar–2000'ler", 'GK'),
    P('volkan', 'Volkan Demirel', '2002–2018', 'GK'),
    P('livakovic', 'Dominik Livaković', "2020'ler", 'GK'),
    // Defans
    P('lugano', 'Diego Lugano', "2000'ler", 'DEF'),
    P('roberto-carlos', 'Roberto Carlos', '2007–2009', 'DEF'),
    P('gokhan-gonul', 'Gökhan Gönül', "2000'ler–2010'lar", 'DEF'),
    P('hasan-ali', 'Hasan Ali Kaldırım', "2000'ler–2010'lar", 'DEF'),
    P('umit-ozat', 'Ümit Özat', "1990'lar–2000'ler", 'DEF'),
    P('bruno-alves', 'Bruno Alves', "2010'lar", 'DEF'),
    P('kjaer', 'Simon Kjær', "2010'lar", 'DEF'),
    P('kadlec', 'Michal Kadlec', "2010'lar", 'DEF'),
    P('caner', 'Caner Erkin', "2010'lar", 'DEF'),
    P('soyuncu', 'Çağlar Söyüncü', "2020'ler", 'DEF'),
    P('ferdi', 'Ferdi Kadıoğlu', "2020'ler", 'DEF'),
    P('osayi', 'Bright Osayi-Samuel', "2020'ler", 'DEF'),
    // Orta saha
    P('alex', 'Alex de Souza', '2004–2012', 'MID'),
    P('emre', 'Emre Belözoğlu', "2000'ler–2010'lar", 'MID'),
    P('topal', 'Mehmet Topal', "2010'lar", 'MID'),
    P('selcuk', 'Selçuk Şahin', "2000'ler–2010'lar", 'MID'),
    P('aurelio', 'Mehmet Aurélio', "2000'ler–2010'lar", 'MID'),
    P('oguz', 'Oğuz Çetin', "1970'ler–1980'ler", 'MID'),
    P('ridvan', 'Rıdvan Dilmen', "1980'ler–1990'lar", 'MID'),
    P('baroni', 'Cristian Baroni', "2000'ler", 'MID'),
    P('meireles', 'Raul Meireles', "2010'lar", 'MID'),
    P('diego', 'Diego Ribas', "2010'lar", 'MID'),
    P('josef', 'Josef de Souza', "2010'lar", 'MID'),
    P('valbuena', 'Mathieu Valbuena', "2010'lar", 'MID'),
    P('ozan-tufan', 'Ozan Tufan', "2010'lar–2020'ler", 'MID'),
    P('mert-hakan', 'Mert Hakan Yandaş', "2010'lar–2020'ler", 'MID'),
    P('fred', 'Fred', "2020'ler", 'MID'),
    P('yuksek', 'İsmail Yüksek', "2020'ler", 'MID'),
    P('szymanski', 'Sebastian Szymański', "2020'ler", 'MID'),
    P('tadic', 'Dušan Tadić', "2020'ler", 'MID'),
    // Forvet
    P('lefter', 'Lefter Küçükandonyadis', "1950'ler–1960'lar", 'FWD'),
    P('can-bartu', 'Can Bartu', "1950'ler–1960'lar", 'FWD'),
    P('zeki-riza', 'Zeki Rıza Sporel', "1910'lar–1920'ler", 'FWD'),
    P('cemil', 'Cemil Turan', "1960'lar–1970'ler", 'FWD'),
    P('aykut', 'Aykut Kocaman', "1989–2000", 'FWD'),
    P('tuncay', 'Tuncay Şanlı', "2000'ler", 'FWD'),
    P('semih', 'Semih Şentürk', "2000'ler", 'FWD'),
    P('deivid', 'Deivid', "2000'ler", 'FWD'),
    P('anelka', 'Nicolas Anelka', "2000'ler", 'FWD'),
    P('sow', 'Moussa Sow', "2010'lar", 'FWD'),
    P('kuyt', 'Dirk Kuyt', "2010'lar", 'FWD'),
    P('emenike', 'Emmanuel Emenike', "2010'lar", 'FWD'),
    P('van-persie', 'Robin van Persie', "2010'lar", 'FWD'),
    P('nani', 'Nani', "2010'lar", 'FWD'),
    P('dzeko', 'Edin Džeko', "2020'ler", 'FWD'),
    P('en-nesyri', 'Youssef En-Nesyri', "2020'ler", 'FWD'),
    P('talisca', 'Anderson Talisca', "2020'ler", 'FWD'),
  ];
  const api = { PLAYERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (global) global.FX_PLAYERS = PLAYERS;
})(typeof window !== 'undefined' ? window : undefined);
