// Real-life missions: find Hebrew text around you and scan it. Static list; completion is stored in progress.
export const MISSIONS = [
  { id: "sign", title: "აბრა ან წარწერა", text: "იპოვე ებრაული წარწერა ქუჩაში, სინაგოგაში ან შენობაზე." },
  { id: "product", title: "პროდუქტის ეტიკეტი", text: "იპოვე ებრაული ასოები შეფუთვაზე ან ეტიკეტზე." },
  { id: "book", title: "წიგნის ყდა", text: "გადაუღე ებრაული წიგნის, სიდურის ან გაზეთის სათაურს." },
  { id: "menu", title: "მენიუ ან განცხადება", text: "იპოვე ებრაული მენიუ, განრიგი ან განცხადება." },
  { id: "home", title: "ებრაული სახლში", text: "იპოვე ებრაული წარწერა სახლში — მეზუზა, კალენდარი, სათამაშო." },
] as const;
export const MISSION_XP = 20;
