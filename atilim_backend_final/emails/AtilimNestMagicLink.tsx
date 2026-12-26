import { Body, Container, Head, Heading, Html, Link, Preview, Text } from "@react-email/components";
import * as React from "react";

interface MagicLinkEmailProps {
  loginUrl: string;
}

export const AtilimNestMagicLink = ({ loginUrl }: MagicLinkEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>AtılımNest'e güvenli giriş bağlantınız hazır.</Preview>
      <Body style={{ backgroundColor: "#f6f9fc", fontFamily: "sans-serif" }}>
        <Container style={{ backgroundColor: "#ffffff", margin: "0 auto", padding: "20px 0 48px", marginBottom: "64px", border: "1px solid #e6ebf1", borderRadius: "5px" }}>
          <Heading style={{ fontSize: "24px", color: "#484848", textAlign: "center", padding: "17px 0 0" }}>AtılımNest'e Hoş Geldiniz!</Heading>
          <Text style={{ margin: "0 0 15px", fontSize: "15px", color: "#3c4149", padding: "0 20px", textAlign: "center" }}>
            Platforma şifresiz ve güvenli bir şekilde giriş yapmak için aşağıdaki butona tıklamanız yeterlidir.
          </Text>
          <Link href={loginUrl} style={{ backgroundColor: "#0033a0", borderRadius: "5px", color: "#fff", fontSize: "15px", fontWeight: "bold", textDecoration: "none", textAlign: "center", display: "block", width: "210px", margin: "20px auto", padding: "14px 7px" }}>
            Giriş Yap
          </Link>
          <Text style={{ fontSize: "12px", color: "#8898aa", padding: "0 20px", marginTop: "40px", textAlign: "center" }}>
            © 2026 StudyNest Ekibi
          </Text>
        </Container>
      </Body>
    </Html>
  );
};
export default AtilimNestMagicLink;