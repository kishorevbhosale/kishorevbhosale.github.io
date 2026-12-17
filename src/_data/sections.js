// Site taxonomy: drives the header menu, sidebar, section hub pages, breadcrumbs and prev/next links.
// Every article URL listed here must exist under src/content/.
export default [
  {
    id: 'dsa',
    title: 'Data Structures & Algorithms',
    short: 'DSA',
    icon: 'binary',
    hue: 350,
    tagline: 'Pattern-based coding practice ladders with hints and Java solutions.',
    description:
      'Topic-wise DSA practice ladders for coding interviews — arrays, two pointers, sliding window, binary search, trees, graphs and heaps — with Java solutions.',
    groups: [
      {
        items: [
          '/dsa/arrays-and-strings/',
          '/dsa/hashing/',
          '/dsa/two-pointers/',
          '/dsa/sliding-window/',
          '/dsa/binary-search/',
          '/dsa/prefix-sum/',
          '/dsa/linked-list/',
          '/dsa/sorting-and-greedy/',
          '/dsa/trees-and-bst/',
          '/dsa/bfs-and-dfs/',
          '/dsa/heap-and-priority-queue/',
          '/dsa/monotonic-stack/',
          '/dsa/string-drills/',
        ],
      },
    ],
  },
  {
    id: 'java',
    title: 'Java',
    short: 'Java',
    icon: 'coffee',
    hue: 25,
    tagline: 'JVM internals, OOP, collections, concurrency and modern Java.',
    description:
      'Java interview preparation: JVM and memory model, OOP, collections internals, exception handling, multithreading and concurrency, and Java 8+ features.',
    groups: [
      {
        title: 'Fundamentals',
        items: [
          '/java/basics/',
          '/java/ecosystem/',
          '/java/oop/',
          '/java/collections/',
          '/java/exception-handling/',
          '/java/memory-management/',
          '/java/multithreading/',
          '/java/java-8-features/',
          '/java/java-17-25-features/',
        ],
      },
    ],
  },
  {
    id: 'design-principles',
    title: 'SOLID & Design Patterns',
    short: 'Design Patterns',
    icon: 'shapes',
    hue: 280,
    tagline: 'SOLID principles and Gang-of-Four patterns with Java examples.',
    description:
      'SOLID principles and design patterns explained with Java examples — SRP, OCP, LSP, ISP, DIP, creational patterns and thread-safe singletons.',
    groups: [
      {
        title: 'SOLID principles',
        items: [
          '/design-principles/single-responsibility-principle/',
          '/design-principles/open-closed-principle/',
          '/design-principles/liskov-substitution-principle/',
          '/design-principles/interface-segregation-principle/',
          '/design-principles/dependency-inversion-principle/',
        ],
      },
      {
        title: 'Design patterns',
        items: ['/design-principles/design-patterns/', '/design-principles/creational-patterns/', '/design-principles/singleton-pattern/'],
      },
    ],
  },
  {
    id: 'spring-boot',
    title: 'Spring Boot',
    short: 'Spring Boot',
    icon: 'leaf',
    hue: 140,
    tagline: 'From servlets and beans to production-ready REST services.',
    description:
      'Spring and Spring Boot for backend interviews — IoC and bean lifecycle, auto-configuration and externalized config, Spring MVC and REST design, JPA and @Transactional, Spring Security with JWT/OAuth2/OIDC, testing, AOP, caching, async, WebFlux and virtual threads, observability, production readiness, debugging, Spring Cloud and AWS.',
    groups: [
      {
        title: 'Foundations',
        items: ['/spring-boot/spring-framework-introduction/', '/spring-boot/servlets/', '/spring-boot/maven/', '/spring-boot/crud-application/'],
      },
      {
        title: 'Core container',
        items: [
          '/spring-boot/spring-beans/',
          '/spring-boot/bean-scopes/',
          '/spring-boot/autowiring/',
          '/spring-boot/stereotype-annotations/',
        ],
      },
      {
        title: 'Spring Boot internals',
        items: ['/spring-boot/auto-configuration/', '/spring-boot/externalized-configuration/', '/spring-boot/annotations/'],
      },
      {
        title: 'Building APIs',
        items: [
          '/spring-boot/controller-annotations/',
          '/spring-boot/spring-mvc-internals/',
          '/spring-boot/rest-api-design/',
          '/spring-boot/exception-handling/',
          '/spring-boot/input-validation/',
          '/spring-boot/rest-api-documentation/',
        ],
      },
      {
        title: 'Data & transactions',
        items: ['/spring-boot/spring-data-jpa/', '/spring-boot/transactions/'],
      },
      {
        title: 'Security',
        items: ['/spring-boot/spring-security/', '/spring-boot/jwt-oauth2-oidc/'],
      },
      {
        title: 'Testing & cross-cutting',
        items: [
          '/spring-boot/testing/',
          '/spring-boot/aspect-oriented-programming/',
          '/spring-boot/caching/',
          '/spring-boot/async-scheduling-events/',
        ],
      },
      {
        title: 'Production',
        items: [
          '/spring-boot/reactive-and-virtual-threads/',
          '/spring-boot/actuator-observability/',
          '/spring-boot/production-readiness/',
          '/spring-boot/debugging-troubleshooting/',
        ],
      },
      {
        title: 'Cloud',
        items: ['/spring-boot/spring-cloud-microservices/', '/spring-boot/aws-integration/'],
      },
      {
        title: 'Revision',
        items: ['/spring-boot/spring-boot-cheat-sheet/'],
      },
    ],
  },
  {
    id: 'microservices',
    title: 'Microservices',
    short: 'Microservices',
    icon: 'boxes',
    hue: 165,
    tagline: 'Service boundaries, cloud-native principles and operability.',
    description:
      'Microservices architecture with Spring Boot — monolith vs microservices, right-sizing with DDD, 15-factor apps, configuration, service discovery, health probes and deployment.',
    groups: [
      {
        title: 'Architecture',
        items: [
          '/microservices/monolith-vs-microservices/',
          '/microservices/right-sizing/',
          '/microservices/cloud-native-applications/',
          '/microservices/cloud-native-benefits/',
          '/microservices/15-factor-app/',
        ],
      },
      {
        title: 'Building & operating',
        items: [
          '/microservices/building-microservices/',
          '/microservices/key-annotations/',
          '/microservices/configuration-management/',
          '/microservices/service-discovery/',
          '/microservices/liveness-and-readiness-probes/',
          '/microservices/deployment-and-scalability/',
        ],
      },
    ],
  },
  {
    id: 'databases',
    title: 'Databases',
    short: 'Databases',
    icon: 'database',
    hue: 190,
    tagline: 'SQL, indexing, transactions, modeling, NoSQL and lakehouse — basics to staff level.',
    description:
      'Database interview preparation from fundamentals to staff level — storage engines, replication and sharding, SQL with 45 most asked interview queries, indexing and query optimization, transactions and MVCC, data modeling, PostgreSQL and MySQL internals, Redis, Elasticsearch, DynamoDB, and warehousing and lakehouse.',
    groups: [
      { title: 'Concepts', items: ['/databases/fundamentals/', '/databases/types-of-databases/', '/databases/choosing-a-database/'] },
      {
        title: 'SQL & relational',
        items: [
          '/databases/sql-essentials/',
          '/databases/sql-interview-queries/',
          '/databases/indexing-and-query-optimization/',
          '/databases/transactions-and-concurrency/',
          '/databases/data-modeling/',
          '/databases/postgresql-and-mysql/',
        ],
      },
      { title: 'NoSQL & search', items: ['/databases/redis/', '/databases/elasticsearch/', '/databases/dynamodb/'] },
      { title: 'Analytics', items: ['/databases/warehousing-and-lakehouse/'] },
      { title: 'Interview prep', items: ['/databases/interview-questions/'] },
    ],
  },
  {
    id: 'databricks',
    title: 'Databricks',
    short: 'Databricks',
    icon: 'layers',
    hue: 8,
    tagline: 'Lakehouse, Spark, Delta, Unity Catalog, pipelines and agents — basics to staff level.',
    description:
      'Databricks interview preparation from fundamentals to staff level — lakehouse architecture, Spark internals, Delta Lake, Unity Catalog, Auto Loader, Structured Streaming, Lakeflow pipelines and jobs, performance tuning, debugging, MLflow and agentic AI.',
    groups: [
      {
        title: 'Foundations',
        items: ['/databricks/platform-architecture/', '/databricks/spark-internals/'],
      },
      {
        title: 'Lakehouse storage & governance',
        items: ['/databricks/delta-lake/', '/databricks/unity-catalog/'],
      },
      {
        title: 'Ingestion & pipelines',
        items: [
          '/databricks/data-ingestion/',
          '/databricks/structured-streaming/',
          '/databricks/lakeflow-declarative-pipelines/',
          '/databricks/medallion-architecture/',
        ],
      },
      {
        title: 'Operations',
        items: [
          '/databricks/jobs-and-ci-cd/',
          '/databricks/databricks-sql/',
          '/databricks/performance-tuning/',
          '/databricks/debugging-troubleshooting/',
        ],
      },
      {
        title: 'ML & agentic AI',
        items: ['/databricks/mlflow-and-machine-learning/', '/databricks/agentic-ai/'],
      },
      {
        title: 'Interview prep',
        items: ['/databricks/system-design-scenarios/', '/databricks/interview-questions/', '/databricks/cheat-sheet/'],
      },
    ],
  },
  {
    id: 'system-design',
    title: 'System Design',
    short: 'System Design',
    icon: 'network',
    hue: 225,
    tagline: 'Building blocks, estimation and end-to-end case studies.',
    description:
      'System design interview prep — framework, estimation, scalability, caching, queues, load balancers, CDN and CAP, plus case studies like WhatsApp and YouTube.',
    groups: [
      {
        title: 'Interview approach',
        items: ['/system-design/interview-framework/', '/system-design/back-of-the-envelope-estimation/', '/system-design/scaling-from-zero-to-millions/'],
      },
      {
        title: 'Core concepts',
        items: [
          '/system-design/building-blocks/',
          '/system-design/scalability/',
          '/system-design/performance-vs-scalability/',
          '/system-design/cap-theorem/',
          '/system-design/distributed-cache/',
          '/system-design/message-queues/',
          '/system-design/rabbitmq/',
        ],
      },
      {
        title: 'Networking components',
        items: [
          '/system-design/dns/',
          '/system-design/cdn/',
          '/system-design/load-balancer/',
          '/system-design/proxy-vs-reverse-proxy/',
          '/system-design/network-protocols/',
          '/system-design/websocket/',
        ],
      },
      {
        title: 'Case studies',
        items: [
          '/system-design/case-studies/url-shortener/',
          '/system-design/case-studies/unique-id-generator/',
          '/system-design/case-studies/notification-system/',
          '/system-design/case-studies/whatsapp/',
          '/system-design/case-studies/youtube/',
          '/system-design/case-studies/ecommerce/',
          '/system-design/case-studies/hotel-booking/',
        ],
      },
    ],
  },
  {
    id: 'low-level-design',
    title: 'Low-Level Design',
    short: 'LLD',
    icon: 'puzzle',
    hue: 40,
    tagline: 'Classic machine-coding problems with clean OOP in Java.',
    description:
      'Low-level design (LLD) interview problems solved in Java — parking lot, elevator, vending machine, ATM, BookMyShow, LRU cache and more — with diagrams and code.',
    groups: [
      {
        title: 'Classic problems',
        items: [
          '/low-level-design/parking-lot/',
          '/low-level-design/elevator-system/',
          '/low-level-design/vending-machine/',
          '/low-level-design/atm/',
          '/low-level-design/lru-cache/',
          '/low-level-design/logging-framework/',
        ],
      },
      {
        title: 'Booking & platforms',
        items: [
          '/low-level-design/movie-ticket-booking/',
          '/low-level-design/hotel-management/',
          '/low-level-design/restaurant-management/',
          '/low-level-design/library-management/',
          '/low-level-design/splitwise/',
          '/low-level-design/stack-overflow/',
        ],
      },
    ],
  },
  {
    id: 'ddia',
    title: 'Designing Data-Intensive Applications',
    short: 'DDIA',
    icon: 'book-open',
    hue: 255,
    tagline: 'Chapter-by-chapter notes and interview questions for DDIA.',
    description:
      'Chapter-by-chapter notes on Designing Data-Intensive Applications (DDIA) with interview questions — replication, partitioning, transactions, consensus, batch and stream processing.',
    groups: [
      {
        title: 'Part I — Foundations',
        items: [
          '/ddia/chapter-1-reliable-scalable-maintainable/',
          '/ddia/chapter-2-data-models/',
          '/ddia/chapter-3-storage-and-retrieval/',
          '/ddia/chapter-4-encoding-and-evolution/',
        ],
      },
      {
        title: 'Part II — Distributed data',
        items: [
          '/ddia/chapter-5-replication/',
          '/ddia/chapter-6-partitioning/',
          '/ddia/chapter-7-transactions/',
          '/ddia/chapter-8-distributed-systems-trouble/',
          '/ddia/chapter-9-consistency-and-consensus/',
        ],
      },
      {
        title: 'Part III — Derived data',
        items: ['/ddia/chapter-10-batch-processing/', '/ddia/chapter-11-stream-processing/', '/ddia/chapter-12-future-of-data-systems/'],
      },
    ],
  },
  {
    id: 'devops',
    title: 'DevOps & Tooling',
    short: 'DevOps',
    icon: 'container',
    hue: 205,
    tagline: 'CI/CD, Git and Docker essentials for backend engineers.',
    description: 'DevOps essentials for backend engineers — CI/CD pipelines, Git command reference, Docker concepts, Docker CLI and Docker Compose.',
    groups: [
      { title: 'Practices', items: ['/devops/introduction/', '/devops/ci-cd-pipeline/', '/devops/git-commands/'] },
      { title: 'Containers', items: ['/devops/docker-overview/', '/devops/vms-vs-containers/', '/devops/docker-commands/', '/devops/docker-compose/'] },
    ],
  },
  {
    id: 'networking-and-apis',
    title: 'Networking & APIs',
    short: 'APIs',
    icon: 'globe',
    hue: 300,
    tagline: 'OSI model, API performance, authentication and API design.',
    description: 'Networking and API fundamentals — the OSI model, API performance techniques, REST API authentication methods and payment gateway API design.',
    groups: [
      {
        title: 'Fundamentals',
        items: ['/networking-and-apis/osi-model/', '/networking-and-apis/api-performance/', '/networking-and-apis/rest-api-authentication/'],
      },
      { title: 'API design', items: ['/networking-and-apis/payment-gateway-api-design/'] },
    ],
  },
  {
    id: 'interview-questions',
    title: 'Interview Questions',
    short: 'Interview Q&A',
    icon: 'messages-square',
    hue: 45,
    tagline: 'Rapid-fire question banks for last-week revision.',
    description:
      'Rapid-revision interview question banks with answers — Java, Spring Boot, microservices, Kafka, Redis, AWS, distributed systems and real-world project questions.',
    groups: [
      {
        title: 'Question banks',
        items: [
          '/interview-questions/java/',
          '/interview-questions/spring-boot/',
          '/interview-questions/microservices/',
          '/interview-questions/kafka-redis-aws/',
          '/interview-questions/distributed-systems/',
          '/interview-questions/real-world-projects/',
        ],
      },
    ],
  },
  {
    id: 'resources',
    title: 'Papers & Resources',
    short: 'Resources',
    icon: 'library',
    hue: 15,
    tagline: 'Foundational papers, engineering blogs and proofs of concept.',
    description: 'Foundational distributed-systems papers (DynamoDB, MapReduce), the best engineering blogs to follow, and hands-on proofs of concept.',
    groups: [
      { title: 'Papers', items: ['/resources/dynamodb-paper/', '/resources/mapreduce-paper/'] },
      { title: 'Further learning', items: ['/resources/engineering-blogs/', '/resources/distributed-replication-poc/'] },
    ],
  },
];
