package com.tabitravel.arch;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.fields;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

class ModularMonolithArchitectureTest {

    private static final JavaClasses MAIN_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.tabitravel");

    @Test
    void controllersNeverAccessJpaRepositoriesDirectly() {
        ArchRule rule = noClasses()
                .that().haveSimpleNameEndingWith("Controller")
                .should().dependOnClassesThat().haveSimpleNameEndingWith("Repository")
                .allowEmptyShould(true);
        rule.check(MAIN_CLASSES);
    }

    @Test
    void bookingModuleNeverDependsDirectlyOnCatalogSearchOrPricingRepositories() {
        ArchRule rule = noClasses()
                .that().resideInAPackage("com.tabitravel.booking..")
                .should().dependOnClassesThat().resideInAnyPackage(
                        "com.tabitravel.catalog..",
                        "com.tabitravel.search..",
                        "com.tabitravel.pricing.."
                )
                .allowEmptyShould(true);
        rule.check(MAIN_CLASSES);
    }

    @Test
    void pureDomainValueObjectsHaveNoSpringOrJpaDependencies() {
        ArchRule rule = noClasses()
                .that().resideInAnyPackage(
                        "com.tabitravel.common.money..",
                        "com.tabitravel.common.time..",
                        "com.tabitravel.booking.domain.."
                )
                .should().dependOnClassesThat().resideInAnyPackage(
                        "org.springframework..",
                        "jakarta.persistence.."
                );
        rule.check(MAIN_CLASSES);
    }

    @Test
    void noAutowiredFieldInjectionAnywhereInMainCode() {
        ArchRule rule = fields()
                .that().areDeclaredInClassesThat().resideInAPackage("com.tabitravel..")
                .should().notBeAnnotatedWith(Autowired.class);
        rule.check(MAIN_CLASSES);
    }
}
