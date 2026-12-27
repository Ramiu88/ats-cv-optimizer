// Initial data loaded into an empty database: the bilingual skills repository
// (table 3.1 of the report) and a small offer catalog for recommendations.
// Same data as the front end's mock (frontend/src/api/seed.js).

const s = (id, label, category, variantsFr, variantsEn) => ({ id, label, category, variantsFr, variantsEn })

export const seedSkills = [
  s('javascript', 'JavaScript', 'Langage', ['javascript', 'js'], ['javascript', 'js', 'ecmascript']),
  s('typescript', 'TypeScript', 'Langage', ['typescript'], ['typescript', 'ts']),
  s('java', 'Java', 'Langage', ['java'], ['java']),
  s('python', 'Python', 'Langage', ['python'], ['python']),
  s('csharp', 'C#', 'Langage', ['c#'], ['c#', 'csharp']),
  s('php', 'PHP', 'Langage', ['php'], ['php']),
  s('sql', 'SQL', 'Base de données', ['sql'], ['sql']),
  s('mongodb', 'MongoDB', 'Base de données', ['mongodb', 'mongo'], ['mongodb', 'mongo']),
  s('postgresql', 'PostgreSQL', 'Base de données', ['postgresql', 'postgres'], ['postgresql', 'postgres']),
  s('mysql', 'MySQL', 'Base de données', ['mysql'], ['mysql']),
  s('springboot', 'Spring Boot', 'Framework', ['spring boot', 'springboot'], ['spring boot', 'springboot']),
  s('react', 'React', 'Framework', ['react', 'reactjs', 'react.js'], ['react', 'reactjs', 'react.js']),
  s('angular', 'Angular', 'Framework', ['angular'], ['angular']),
  s('nodejs', 'Node.js', 'Framework', ['node.js', 'nodejs', 'node'], ['node.js', 'nodejs', 'node']),
  s('express', 'Express', 'Framework', ['express', 'express.js'], ['express', 'express.js']),
  s('dotnet', '.NET', 'Framework', ['.net', 'asp.net'], ['.net', 'asp.net', 'dotnet']),
  s('laravel', 'Laravel', 'Framework', ['laravel'], ['laravel']),
  s('restapi', 'API REST', 'Concept', ['api rest', 'apis rest', 'services web rest'], ['rest api', 'rest apis', 'restful services', 'restful']),
  s('microservices', 'Microservices', 'Concept', ['microservices', 'architecture microservices'], ['microservices']),
  s('oop', 'Programmation orientée objet', 'Concept', ['programmation orientee objet', 'poo'], ['object-oriented programming', 'oop']),
  s('docker', 'Docker', 'Outil', ['docker'], ['docker']),
  s('kubernetes', 'Kubernetes', 'Outil', ['kubernetes', 'k8s'], ['kubernetes', 'k8s']),
  s('git', 'Git', 'Outil', ['git', 'github', 'gitlab'], ['git', 'github', 'gitlab']),
  s('cicd', 'CI/CD', 'Outil', ['ci/cd', 'integration continue'], ['ci/cd', 'continuous integration']),
  s('linux', 'Linux', 'Outil', ['linux'], ['linux']),
  s('aws', 'AWS', 'Cloud', ['aws'], ['aws', 'amazon web services']),
  s('azure', 'Azure', 'Cloud', ['azure'], ['azure']),
  s('agile', 'Agile / Scrum', 'Méthode', ['agile', 'scrum', 'methodes agiles'], ['agile', 'scrum']),
  s('projectmgmt', 'Gestion de projet', 'Méthode', ['gestion de projet', 'pilotage de projet'], ['project management']),
  s('unittest', 'Tests unitaires', 'Méthode', ['tests unitaires', 'junit', 'jest'], ['unit testing', 'unit tests', 'junit', 'jest']),
  s('communication', 'Communication', 'Savoir-être', ['communication'], ['communication']),
  s('teamwork', 'Travail en équipe', 'Savoir-être', ['travail en equipe', 'esprit d\'equipe'], ['teamwork', 'team player']),
  s('english', 'Anglais', 'Langue', ['anglais'], ['english']),
  s('french', 'Français', 'Langue', ['francais'], ['french']),
]

const o = (id, title, company, location, text) => ({ id, title, company, location, text, inCatalog: true })

export const seedCatalog = [
  o('cat1', 'Développeur Java Junior', 'TechNord', 'Tanger',
    'Nous recherchons un développeur Java junior pour rejoindre notre équipe. Maîtrise de Java et Spring Boot. Conception d\'API REST et de microservices. Connaissance de SQL et PostgreSQL. Utilisation de Git et Docker. Travail en méthodes agiles (Scrum). Bon niveau de français et d\'anglais.'),
  o('cat2', 'Full-Stack JavaScript Developer', 'Atlas Digital', 'Casablanca',
    'We are hiring a full-stack developer. Strong skills in JavaScript, TypeScript, React and Node.js with Express. Experience building REST APIs and working with MongoDB. Familiarity with Docker, Git and CI/CD. Agile team, English required.'),
  o('cat3', 'Développeur Front-End React', 'Kenza Labs', 'Rabat',
    'Développement d\'interfaces web avec React et TypeScript. Intégration d\'API REST. Tests unitaires avec Jest. Utilisation de Git. Esprit d\'équipe et bonne communication.'),
  o('cat4', 'Ingénieur DevOps Junior', 'CloudMaroc', 'Casablanca',
    'Mise en place de pipelines CI/CD. Administration Linux. Conteneurisation avec Docker et orchestration Kubernetes. Expérience sur AWS ou Azure appréciée. Scripting Python.'),
  o('cat5', 'Développeur .NET', 'Finexa', 'Tanger',
    'Développement d\'applications en C# et ASP.NET. Base de données SQL Server (SQL). Programmation orientée objet. API REST. Git. Méthodologie Scrum.'),
  o('cat6', 'Développeur PHP / Laravel', 'WebSahara', 'Marrakech',
    'Développement de sites et d\'applications web avec PHP et Laravel. Base MySQL. Intégration front-end JavaScript. Git. Autonomie et communication.'),
]
